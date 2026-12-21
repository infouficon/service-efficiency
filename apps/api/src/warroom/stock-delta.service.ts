import { BadRequestException, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { erpConfigFrom, odataRows, type ErpConfig } from '../erp/erp-sync.service';
import { onProductionFmp, quietWindow, WARROOM_SLOTS } from './serial-check.service';
import { peekSnapshot, safeMessage, warroomMode, withWarroom } from './warroom-sync.service';

/**
 * D209: stock between two warroom snapshots.
 *
 * Warroom pulls the whole ERP stock 5 times a day, so the numbers staff see can be 3 hours old in the day and 10 hours old
 * at shop opening. Between snapshots SES reads only what changed, straight from the ERP's OData, one small request at a time:
 * - `ProductStore_detail` rows whose `_ModificationTimestamp` moved (status, branch, quantity of a serial), and
 * - `POS_front_sale_detail` bill lines that moved: a serial on a `complete` bill line is sold even while FileMaker still has
 *   it `ready` (warroom subtracts sold serials the same way; on 2026-12-15 three serials billed at 18:45-20:59 only got a new
 *   stock timestamp at 22:03).
 * Every changed serial is kept in `ErpStockUnit`. Each run compares what FileMaker says now with what the warroom snapshot
 * counted for that serial (`mart.stock_mv`, one row per serial) and stores the difference per branch and SKU in
 * `BranchInventory.erpDelta`, together with the snapshot it was measured against (`erpDeltaBase`). A serial the snapshot
 * already reflects adds nothing, so a bulk re-stamp of unchanged rows (FileMaker does that, e.g. 500+ rows at 14:00:47) is
 * harmless. Rows without a serial and parts SES does not have are left to the snapshot.
 *
 * Modes (`STOCK_DELTA`): `off` (default), `shadow` (computed and stored, what staff see does not change) and `on` (staff see
 * `erpReady + erpDelta`, see `availableUnits`). The snapshot stays the base: a new one is measured against again from scratch.
 * Guards like the serial check: one request at a time across SES (`onProductionFmp`), 10 s, no retry, a 10-minute pause after a
 * failure, nothing around warroom's pulls, and a bill window holding more than `BACKLOG_CAP` rows (a mass re-stamp such as the
 * ERP's database recovery of 2026-09-22) stops the delta until the next snapshot.
 *
 * D210: FileMaker re-stamps the whole stock table in a nightly batch (2026-12-16 05:02:21-05:03:02, about 108k rows), which
 * stopped the delta for the morning. A stock window holding more than `SLICE_CAP` rows is now read again in time slices that
 * narrow around the batch (one request first asks whether a slice holds more than the cap), and a one-minute slice still holding
 * more is skipped. What the batch itself changed then waits for the next snapshot, as it would without the delta; sales still
 * come from the bill lines. The bill feed is never skipped, because a session stops holding its unit once bills are read past
 * it.
 */
export type DeltaMode = 'off' | 'shadow' | 'on';

const TICK_MS = 60_000;
const DEFAULT_MINUTES = 2;
/** Each window starts this much before the end of the last one: rows committed late, or read mid-change, are read again. */
const OVERLAP_MS = 5 * 60_000;
/** A first run (or a run after a new snapshot) starts this long before the snapshot time. */
const BEFORE_SNAPSHOT_MS = 30 * 60_000;
const PAGE = 500;
/** The write of a run is one UPDATE per adjusted row; Prisma's default 5 s limit was hit on prod while the pool was busy (D213). */
const TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 };
/** Requests per feed per run (the question whether a slice is too full counts as one). */
const PAGES_PER_RUN = 6;
export const BACKLOG_CAP = 20_000;
/** A stock window holding more rows than this is read in slices; a one-minute slice holding more is an ERP batch, skipped. */
export const SLICE_CAP = 5_000;
/** Slices start this wide, halve while they hold too many rows and double (up to the max) while they do not. */
const SLICE_START_MS = 4 * 60_000;
const SLICE_MIN_MS = 60_000;
const SLICE_MAX_MS = 60 * 60_000;
const TIMEOUT_MS = 10_000;
const PAUSE_MS = 10 * 60_000;
const LOCK_MS = 5 * 60_000;
/** Serials whose last change is this much older than the snapshot are in it: they are dropped. */
const KEEP_MS = 2 * 3600_000;
/** A bill read up to T covers sessions completed before T minus this (FileMaker clock, late commits). */
export const SETTLE_MS = 5 * 60_000;
/** A delta that has not been brought up to date for this long is not used. */
export const FRESH_MS = 15 * 60_000;
const BANGKOK_MS = 7 * 3600_000;

const FEEDS = {
  stock: {
    entity: 'ProductStore_detail',
    select: 'product_sn,product_upc,BranchStore_id,status,qty,_ModificationTimestamp,_CreationTimestamp',
  },
  bill: {
    entity: 'POS_front_sale_detail',
    select: 'product_sn,invBill,invStatus,_ModificationTimestamp,_CreationTimestamp',
  },
} as const;
type Feed = keyof typeof FEEDS;

export function parseDeltaMode(value: string | undefined | null): DeltaMode {
  const v = (value ?? '').trim().toLowerCase();
  return v === 'shadow' || v === 'on' ? v : 'off';
}

/** FileMaker writes Bangkok wall time with a `Z` on the end (erp-integration.md §3.3): an instant as such a literal. */
export function fmLiteral(at: Date): string {
  return `${new Date(at.getTime() + BANGKOK_MS).toISOString().slice(0, 19)}Z`;
}

/** A timestamp as FileMaker sends it, read as Bangkok wall time (never as UTC). Null when unreadable. */
export function fmInstant(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2}(?:\.\d+)?)/.exec(value.trim());
  if (!m) return null;
  const at = new Date(`${m[1]}T${m[2]}+07:00`);
  return Number.isNaN(at.getTime()) ? null : at;
}

/** Values encoded, but `:` `,` `'` kept as FileMaker wants them; the `$` of the options stays literal (never `%24`). */
const encode = (v: string) =>
  encodeURIComponent(v).replace(/%3A/g, ':').replace(/%2C/g, ',').replace(/%27/g, "'");

/**
 * One page of a feed's window. D212: bill lines only from `createdFrom` on (snapshot minus 30 minutes): an older line never
 * sells a unit (D209), and FileMaker re-stamps old lines by the ten thousand (2026-12-16 10:47, 20:49-22:10 the night before).
 */
export function windowQuery(feed: Feed, from: Date, to: Date, skip: number, top = PAGE, createdFrom: Date | null = null): string {
  const created = createdFrom ? ` and _CreationTimestamp ge ${fmLiteral(createdFrom)}` : '';
  const filter = `_ModificationTimestamp ge ${fmLiteral(from)} and _ModificationTimestamp lt ${fmLiteral(to)}${created}`;
  return `$filter=${encode(filter)}&$select=${FEEDS[feed].select}&$top=${top}${skip > 0 ? `&$skip=${skip}` : ''}`;
}

const text = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};
const serialOf = (v: unknown): string | null => {
  const s = text(v);
  return s && s.length <= 64 ? s : null;
};

export interface StockChange {
  sn: string;
  status: string | null;
  erpBranchId: number | null;
  upc: string | null;
  qty: number;
  at: Date;
  createdAt: Date | null;
}
export interface BillChange {
  sn: string;
  billNo: string | null;
  billStatus: string | null;
  at: Date;
  createdAt: Date | null;
}

export function stockChange(row: Record<string, unknown>): StockChange | null {
  const sn = serialOf(row.product_sn);
  const at = fmInstant(row._ModificationTimestamp);
  if (!sn || !at) return null;
  const branch = Number(row.BranchStore_id);
  const qty = Number(row.qty);
  return {
    sn,
    status: text(row.status),
    erpBranchId: Number.isInteger(branch) && branch > 0 ? branch : null,
    upc: text(row.product_upc)?.slice(0, 64) ?? null,
    // warroom: COALESCE(qty, 0)
    qty: Number.isFinite(qty) ? Math.trunc(qty) : 0,
    at,
    createdAt: fmInstant(row._CreationTimestamp),
  };
}

export function billChange(row: Record<string, unknown>): BillChange | null {
  const sn = serialOf(row.product_sn);
  const at = fmInstant(row._ModificationTimestamp);
  if (!sn || !at) return null;
  return {
    sn,
    billNo: text(row.invBill)?.slice(0, 64) ?? null,
    billStatus: text(row.invStatus)?.slice(0, 32) ?? null,
    at,
    createdAt: fmInstant(row._CreationTimestamp),
  };
}

/** What SES keeps of a serial that changed since the snapshot. */
export interface UnitState {
  sn: string;
  status: string | null;
  erpBranchId: number | null;
  upc: string | null;
  qty: number | null;
  stockModAt: Date | null;
  stockCreatedAt: Date | null;
  billStatus: string | null;
  billCreatedAt: Date | null;
}
/** The serial's row in `mart.stock_mv` (the snapshot), if it has one. */
export interface BaselineUnit {
  sn: string;
  branchCode: string;
  partNo: string;
  stockType: string;
  status: string | null;
  qty: number;
}
export interface SesBranch {
  id: string;
  code: string;
  erpBranchId: number | null;
}
export interface Adjustments {
  /** `${branchId}\u0000${skuId}` -> units to add to the snapshot's ready count */
  byKey: Map<string, number>;
  counted: number;
  /** serials left to the snapshot: no part SES knows, a hand-made branch, a quantity other than one... */
  skipped: number;
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * The per-branch, per-SKU difference between what FileMaker says now and what the snapshot counted, for the serials that
 * changed. Pure: everything comes in as maps.
 *
 * A serial the snapshot does not have is added only when its stock row was created after `newSince` (a unit received since).
 * An older row missing from the snapshot is mostly a unit sold before it that FileMaker still calls `ready` (warroom drops
 * serials found on a complete bill): a re-stamp must not bring it back. A unit returned since waits for the next snapshot.
 * Likewise a bill line sells its serial only when the line was created after `newSince`: FileMaker re-stamps old bill lines too
 * (2026-12-16: a bill of 2026-11-26 and a "ค้างรับ" Shopee bill of 2026-12-09, both units still `ready` in FileMaker and counted
 * by the snapshot), and an old sale is already in the snapshot either way.
 */
export function adjustments(
  units: UnitState[],
  baseline: Map<string, BaselineUnit>,
  branches: SesBranch[],
  skuByPart: Map<string, string>,
  partByUpc: Map<string, string>,
  newSince: Date,
): Adjustments {
  // Same choice as the snapshot sync: for a code held by two SES branches, the one linked to the ERP wins.
  const byCode = new Map<string, SesBranch>();
  for (const b of branches) {
    const prev = byCode.get(b.code);
    if (!prev || b.erpBranchId !== null) byCode.set(b.code, b);
  }
  const byErpId = new Map<number, SesBranch>();
  for (const b of branches) if (b.erpBranchId !== null) byErpId.set(b.erpBranchId, b);

  const soldSince = (u: UnitState) =>
    u.billStatus === 'complete' && u.billCreatedAt !== null && u.billCreatedAt >= newSince;
  // Ready the way warroom counts it: it only pulls `status eq 'ready'` (and `transfer`), and a sold serial does not count.
  const readyNow = (u: UnitState) => u.status === 'ready' && !soldSince(u);
  const byKey = new Map<string, number>();
  const add = (branchId: string, skuId: string, n: number) => {
    const k = `${branchId}\u0000${skuId}`;
    byKey.set(k, (byKey.get(k) ?? 0) + n);
  };
  let counted = 0;
  let skipped = 0;
  for (const u of units) {
    const base = baseline.get(u.sn);
    const part = base?.partNo ?? (u.upc ? partByUpc.get(norm(u.upc)) : undefined);
    const skuId = part ? skuByPart.get(norm(part)) : undefined;
    // A serial seen only on a bill line, never as a stock row since the snapshot, and not sold: nothing is known.
    const known = u.stockModAt !== null || soldSince(u);
    if (!skuId || !known) {
      skipped += 1;
      continue;
    }
    const baseBranch = base ? byCode.get(base.branchCode) : undefined;
    // A branch matched only by code cannot be followed by FileMaker's branch id: leave it to the snapshot.
    if (baseBranch && baseBranch.erpBranchId === null) {
      skipped += 1;
      continue;
    }
    // Unchanged in substance (same status text, same branch, same quantity): a re-stamp, whatever the snapshot made of it.
    if (
      base &&
      u.stockModAt !== null &&
      !soldSince(u) &&
      base.status !== null &&
      u.status === base.status &&
      u.qty === base.qty &&
      u.erpBranchId !== null &&
      byErpId.get(u.erpBranchId)?.id === baseBranch?.id
    ) {
      counted += 1;
      continue;
    }
    if (base && base.stockType === 'ready' && baseBranch) add(baseBranch.id, skuId, -base.qty);
    const fresh = base !== undefined || (u.stockCreatedAt !== null && u.stockCreatedAt >= newSince);
    if (u.stockModAt !== null && readyNow(u) && u.erpBranchId !== null && fresh) {
      const now = byErpId.get(u.erpBranchId);
      if (now) add(now.id, skuId, u.qty ?? 0);
    }
    counted += 1;
  }
  for (const [k, v] of byKey) if (v === 0) byKey.delete(k);
  return { byKey, counted, skipped };
}

const baselineSql = `
  SELECT product_sn AS sn, branch_code, product_model AS part_no, stock_type, status, qty
    FROM mart.stock_mv
   WHERE product_sn = ANY($1::text[])`;

/** The snapshot's rows for these serials (read-only, like the snapshot sync). */
export async function readBaseline(url: string, sns: string[]): Promise<Map<string, BaselineUnit>> {
  const out = new Map<string, BaselineUnit>();
  for (let i = 0; i < sns.length; i += 2000) {
    const chunk = sns.slice(i, i + 2000);
    const res = await withWarroom(url, (c) => c.query<Record<string, unknown>>(baselineSql, [chunk]), {
      name: 'ses-stock-delta',
    });
    for (const r of res.rows) {
      const sn = text(r.sn);
      const branchCode = text(r.branch_code);
      const partNo = text(r.part_no);
      if (!sn || !branchCode || !partNo) continue;
      out.set(sn, {
        sn,
        branchCode,
        partNo,
        stockType: text(r.stock_type) ?? 'ready',
        status: text(r.status),
        qty: Number(r.qty) || 0,
      });
    }
  }
  return out;
}

export interface FeedRun {
  requests: number;
  rows: number;
  ms: number;
  /** the window end read completely in this run, if one was */
  completedTo: string | null;
  /** one-minute slices skipped in this run as an ERP batch re-stamp (stock only), `from/to` */
  skippedSlices: string[];
}
export interface DeltaSummary {
  mode: DeltaMode;
  baseAsOf: string | null;
  stock: FeedRun;
  bill: FeedRun;
  units: number;
  counted: number;
  skipped: number;
  rowsAdjusted: number;
  /** D216: rows whose stored delta really changed this run (the only rows written) */
  rowsWritten?: number;
  unitsAdded: number;
  unitsRemoved: number;
  note?: string;
}

export interface DeltaStatus {
  mode: DeltaMode;
  configured: boolean;
  minutes: number;
  baseAsOf: string | null;
  readUpTo: string | null;
  inUse: boolean;
  untrusted: string | null;
  pausedUntil: string | null;
  lastRunAt: string | null;
  lastOkAt: string | null;
  lastError: string | null;
  lastSummary: unknown;
  units: number;
  rowsAdjusted: number;
  /** the stock feed is reading slices up to this time (after a window held an ERP batch re-stamp) */
  slicingUntil: string | null;
  /** end of the last one-minute slice skipped as an ERP batch re-stamp */
  skippedTo: string | null;
}

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/**
 * When the delta drives what staff see (`STOCK_DELTA=on`, brought up to date in the last `FRESH_MS` and trusted): the time up
 * to which bills are known in it, minus `SETTLE_MS`. A session completed before this no longer holds a unit (its sale is in
 * `erpDelta`). Null otherwise: staff see the snapshot alone.
 */
export async function deltaSettledAt(prisma: PrismaService, config: ConfigService, now = new Date()): Promise<Date | null> {
  if (parseDeltaMode(config.get<string>('STOCK_DELTA')) !== 'on' || warroomMode(config) !== 'on') return null;
  const state = await prisma.erpStockDeltaState.findUnique({
    where: { id: 1 },
    select: { readUpTo: true, untrusted: true },
  });
  if (!state?.readUpTo || state.untrusted) return null;
  if (now.getTime() - state.readUpTo.getTime() > FRESH_MS) return null;
  return new Date(state.readUpTo.getTime() - SETTLE_MS);
}

@Injectable()
export class StockDeltaService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger('StockDelta');
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  /** Cheap local pre-check only; the database row decides (two containers share it). */
  private lastStart = 0;
  /** Rows one bill window may hold before the delta gives up until the next snapshot (lowered in tests). */
  backlogCap = BACKLOG_CAP;
  /** Rows a stock window or slice may hold before it is sliced or skipped (lowered in tests). */
  sliceCap = SLICE_CAP;
  /** Replaced in tests: the snapshot rows of these serials. */
  baselineReader: (sns: string[]) => Promise<Map<string, BaselineUnit>> = (sns) =>
    readBaseline(this.warroomUrl() as string, sns);
  /** Replaced in tests: newest snapshot time in warroom. */
  snapshotReader: () => Promise<Date | null> = async () => (await peekSnapshot(this.warroomUrl() as string)).asOf;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  mode(): DeltaMode {
    return parseDeltaMode(this.config.get<string>('STOCK_DELTA'));
  }
  private warroomUrl(): string | null {
    return (this.config.get<string>('WARROOM_DATABASE_URL') ?? '').trim() || null;
  }
  private erp(): ErpConfig | null {
    return erpConfigFrom(this.config);
  }
  private configured(): boolean {
    return this.warroomUrl() !== null && this.erp() !== null && warroomMode(this.config) !== 'off';
  }
  minutes(): number {
    const n = Number((this.config.get<string>('STOCK_DELTA_MINUTES') ?? '').trim() || DEFAULT_MINUTES);
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : DEFAULT_MINUTES;
  }

  onApplicationBootstrap(): void {
    if (this.mode() === 'off') return;
    if (!this.configured()) {
      this.log.warn('STOCK_DELTA is set but WARROOM_DATABASE_URL / ERP_ODATA_* / WARROOM_STOCK_MODE are not: not running');
      return;
    }
    this.timer = setInterval(() => void this.tick().catch((error: unknown) => this.log.error(`stock delta run crashed: ${error instanceof Error ? error.message : String(error)}`)), TICK_MS);
    this.timer.unref();
    this.log.log(`Stock delta: mode=${this.mode()}, every ${this.minutes()} min`);
  }
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now = new Date()): Promise<void> {
    if (this.running || this.mode() === 'off' || !this.configured()) return;
    if (now.getTime() - this.lastStart < this.minutes() * 60_000 - 5_000) return;
    if (quietWindow(now, this.config.get<string>('SERIAL_CHECK_QUIET') ?? WARROOM_SLOTS)) return;
    try {
      await this.runOnce(now, true);
    } catch (error) {
      this.log.warn(`stock delta run failed: ${safeMessage(error)}`);
    }
  }

  /** ADMIN's "run now": refused around warroom's pulls, like the schedule. */
  async runNow(): Promise<DeltaSummary | null> {
    if (!this.configured()) throw new BadRequestException('ยังไม่ได้ตั้ง WARROOM_DATABASE_URL / ERP_ODATA_* หรือ WARROOM_STOCK_MODE ปิดอยู่');
    const quiet = quietWindow(new Date(), this.config.get<string>('SERIAL_CHECK_QUIET') ?? WARROOM_SLOTS);
    if (quiet) throw new BadRequestException(`งดถาม FileMaker ช่วงที่ warroom ดึงข้อมูล (${quiet})`);
    const state = await this.prisma.erpStockDeltaState.findUnique({ where: { id: 1 }, select: { pausedUntil: true } });
    if (state?.pausedUntil && state.pausedUntil > new Date())
      throw new BadRequestException('FileMaker ตอบช้าหรือผิดพลาดรอบก่อน พัก 10 นาที');
    return this.runOnce();
  }

  /**
   * One run if no container holds the lock and FileMaker is not in a pause after a failure; a scheduled run also only when the
   * last run (in any container) started at least `STOCK_DELTA_MINUTES` ago. Returns null when it did not run.
   */
  async runOnce(now = new Date(), scheduled = false): Promise<DeltaSummary | null> {
    if (this.running) return null;
    this.running = true;
    this.lastStart = now.getTime();
    try {
      await this.prisma.erpStockDeltaState.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
      const claimed = await this.prisma.erpStockDeltaState.updateMany({
        where: {
          id: 1,
          AND: [
            { OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
            { OR: [{ pausedUntil: null }, { pausedUntil: { lte: now } }] },
            ...(scheduled
              ? [{ OR: [{ lastRunAt: null }, { lastRunAt: { lte: new Date(now.getTime() - this.minutes() * 60_000 + 5_000) } }] }]
              : []),
          ],
        },
        data: { lockedUntil: new Date(now.getTime() + LOCK_MS), lastRunAt: now },
      });
      if (claimed.count === 0) return null;
      try {
        const summary = await this.run(now);
        await this.prisma.erpStockDeltaState.update({
          where: { id: 1 },
          data: {
            lockedUntil: null,
            pausedUntil: null,
            lastOkAt: new Date(),
            lastError: null,
            lastSummary: summary as unknown as Prisma.InputJsonValue,
          },
        });
        return summary;
      } catch (error) {
        // The pause is in the shared row, so no container asks FileMaker again for 10 minutes.
        await this.prisma.erpStockDeltaState.update({
          where: { id: 1 },
          data: { lockedUntil: null, pausedUntil: new Date(Date.now() + PAUSE_MS), lastError: safeMessage(error) },
        });
        throw error;
      }
    } finally {
      this.running = false;
    }
  }

  private async run(now: Date): Promise<DeltaSummary> {
    const mode = this.mode();
    const empty = (): FeedRun => ({ requests: 0, rows: 0, ms: 0, completedTo: null, skippedSlices: [] });
    const summary: DeltaSummary = {
      mode,
      baseAsOf: null,
      stock: empty(),
      bill: empty(),
      units: 0,
      counted: 0,
      skipped: 0,
      rowsAdjusted: 0,
      unitsAdded: 0,
      unitsRemoved: 0,
    };
    // The snapshot SES applied, and the one warroom holds now: the delta is measured against them only when they agree.
    const applied = (await this.prisma.branchInventory.aggregate({ _max: { erpAsOf: true } }))._max.erpAsOf;
    const latest = await this.snapshotReader();
    if (!applied || !latest || Math.abs(latest.getTime() - applied.getTime()) > 1000) {
      summary.note = 'รอซิงก์ snapshot ใหม่จาก warroom ก่อน';
      return summary;
    }
    summary.baseAsOf = applied.toISOString();
    let state = await this.prisma.erpStockDeltaState.findUniqueOrThrow({ where: { id: 1 } });

    // A new snapshot: drop what it already holds; after a mass re-stamp, start again from it.
    if (!state.baseAsOf || state.baseAsOf.getTime() !== applied.getTime()) {
      const start = new Date(applied.getTime() - BEFORE_SNAPSHOT_MS);
      const restart = state.untrusted !== null || state.stockFrom === null || state.billFrom === null;
      if (restart) await this.prisma.erpStockUnit.deleteMany({});
      else
        await this.prisma.$executeRaw`
          DELETE FROM ErpStockUnit
           WHERE GREATEST(COALESCE(stockModAt, '1970-01-01'), COALESCE(billModAt, '1970-01-01')) < ${new Date(applied.getTime() - KEEP_MS)}`;
      state = await this.prisma.erpStockDeltaState.update({
        where: { id: 1 },
        data: {
          baseAsOf: applied,
          untrusted: null,
          ...(restart
            ? {
                stockFrom: start,
                stockTo: null,
                stockSkip: 0,
                stockDone: null,
                stockSliceUntil: null,
                stockSliceMs: null,
                stockSkippedTo: null,
                billFrom: start,
                billTo: null,
                billSkip: 0,
                billDone: null,
                readUpTo: null,
              }
            : // D212: the bill filter starts at the snapshot, so a bill window paged under the old one is read again
              { billTo: null, billSkip: 0 }),
        },
      });
    }

    if (!state.untrusted) {
      const cfg = this.erp() as ErpConfig;
      for (const feed of ['stock', 'bill'] as const) {
        const done = await this.readFeed(cfg, feed, now, summary[feed], new Date(applied.getTime() - BEFORE_SNAPSHOT_MS));
        if (done === 'mass') {
          await this.prisma.erpStockDeltaState.update({
            where: { id: 1 },
            data: { untrusted: `${FEEDS[feed].entity}: เกิน ${this.backlogCap} แถวในช่วงเดียว (ERP ประทับเวลาใหม่ทั้งก้อน) รอ snapshot ถัดไป` },
          });
          break;
        }
      }
      state = await this.prisma.erpStockDeltaState.findUniqueOrThrow({ where: { id: 1 } });
    }

    // Compute and store the difference per branch and SKU (also in `shadow`, so it can be compared before it is used).
    if (state.untrusted) {
      await this.prisma.$executeRaw`UPDATE BranchInventory SET erpDelta = NULL, erpDeltaBase = NULL WHERE erpDeltaBase IS NOT NULL`;
      summary.note = state.untrusted;
      return summary;
    }
    const units = await this.prisma.erpStockUnit.findMany({
      select: {
        sn: true,
        status: true,
        erpBranchId: true,
        upc: true,
        qty: true,
        stockModAt: true,
        stockCreatedAt: true,
        billStatus: true,
        billCreatedAt: true,
      },
    });
    summary.units = units.length;
    const baseline = units.length ? await this.baselineReader(units.map((u) => u.sn)) : new Map<string, BaselineUnit>();
    const [branches, skus] = await Promise.all([
      this.prisma.branch.findMany({ select: { id: true, code: true, erpBranchId: true } }),
      this.prisma.productSku.findMany({ select: { id: true, sku: true, upc: true } }),
    ]);
    const skuByPart = new Map(skus.map((s) => [norm(s.sku), s.id]));
    const partByUpc = new Map<string, string>();
    for (const s of skus) if (s.upc) partByUpc.set(norm(s.upc), s.sku);
    const adj = adjustments(units, baseline, branches, skuByPart, partByUpc, new Date(applied.getTime() - BEFORE_SNAPSHOT_MS));
    summary.counted = adj.counted;
    summary.skipped = adj.skipped;

    const wanted = new Map<string, number>(adj.byKey);
    // D216: BranchInventory has no index on erpAsOf, so the old "reset every row, then set the changed ones" statements scanned and
    // locked the whole table inside the transaction every two minutes, and the shop's own steps (taking goods off the shelf, the
    // order form) waited behind them until Prisma's 5 s limit. Now a plain read (no locks) finds the rows whose numbers really
    // change, and only those are written, each by primary key.
    const rows = await this.prisma.branchInventory.findMany({
      where: { OR: [{ erpAsOf: applied }, { erpDeltaBase: { not: null } }] },
      select: { id: true, branchId: true, skuId: true, erpAsOf: true, erpDelta: true, erpDeltaBase: true },
    });
    const changes: { id: string; erpDelta: number | null; erpDeltaBase: Date | null }[] = [];
    for (const row of rows) {
      const current = row.erpAsOf?.getTime() === applied.getTime();
      const v = current ? (wanted.get(`${row.branchId}\u0000${row.skuId}`) ?? 0) : null;
      if (current && v !== 0 && v !== null) {
        summary.rowsAdjusted += 1;
        if (v > 0) summary.unitsAdded += v;
        else summary.unitsRemoved -= v;
      }
      const base = current ? applied : null;
      if (row.erpDelta === v && (row.erpDeltaBase?.getTime() ?? null) === (base?.getTime() ?? null)) continue;
      changes.push({ id: row.id, erpDelta: v, erpDeltaBase: base });
    }
    summary.rowsWritten = changes.length;
    if (changes.length) {
      await this.prisma.$transaction(async (tx) => {
        for (const c of changes) {
          // the row is written only if its snapshot is still the one read above (a sync may have moved it since)
          if (c.erpDeltaBase)
            await tx.$executeRaw`UPDATE BranchInventory SET erpDelta = ${c.erpDelta}, erpDeltaBase = ${c.erpDeltaBase}
               WHERE id = ${c.id} AND erpAsOf = ${applied}`;
          else
            await tx.$executeRaw`UPDATE BranchInventory SET erpDelta = NULL, erpDeltaBase = NULL
               WHERE id = ${c.id} AND (erpAsOf IS NULL OR erpAsOf <> ${applied})`;
        }
      }, TX_OPTIONS);
    }
    return summary;
  }

  /**
   * Reads at most `PAGES_PER_RUN` requests of one feed, keeps what it saw, and moves the window on when it was read to the end.
   * A plain window is read once a run; slices (stock only, D210) follow each other while requests are left. `mass` when a bill
   * window holds more than `BACKLOG_CAP` rows.
   */
  private async readFeed(cfg: ErpConfig, feed: Feed, now: Date, out: FeedRun, newSince: Date): Promise<'ok' | 'mass'> {
    const started = Date.now();
    const cap = feed === 'stock' ? this.sliceCap : this.backlogCap;
    let requests = 0;
    const ask = async (from: Date, to: Date, skip: number, top = PAGE) => {
      requests += 1;
      out.requests += 1;
      const query = windowQuery(feed, from, to, skip, top, feed === 'bill' ? newSince : null);
      return (await onProductionFmp(() => odataRows(cfg, FEEDS[feed].entity, query, TIMEOUT_MS, 1))) as Record<string, unknown>[];
    };
    const save = (data: Prisma.ErpStockDeltaStateUpdateInput) => this.prisma.erpStockDeltaState.update({ where: { id: 1 }, data });
    try {
      while (requests < PAGES_PER_RUN) {
        const state = await this.prisma.erpStockDeltaState.findUniqueOrThrow({ where: { id: 1 } });
        const at = feed === 'stock'
          ? { from: state.stockFrom, to: state.stockTo, skip: state.stockSkip }
          : { from: state.billFrom, to: state.billTo, skip: state.billSkip };
        if (!at.from) throw new Error(`stock delta: ${feed} window has no start`);
        const slice =
          feed === 'stock' && state.stockSliceUntil && state.stockSliceMs
            ? { until: state.stockSliceUntil, ms: state.stockSliceMs }
            : null;
        const from = at.from;
        const to = at.to ?? (slice ? new Date(Math.min(from.getTime() + slice.ms, slice.until.getTime())) : now);
        let skip = at.skip;
        let over = false;
        if (slice && skip === 0) {
          // A new slice needs the question and at least one page.
          if (requests + 2 > PAGES_PER_RUN) break;
          over = (await ask(from, to, cap, 1)).length > 0;
        }
        let completed = false;
        while (!over && !completed && requests < PAGES_PER_RUN) {
          const rows = await ask(from, to, skip);
          out.rows += rows.length;
          if (feed === 'stock') await this.keepStock(rows.map(stockChange).filter((c): c is StockChange => c !== null));
          else await this.keepBill(rows.map(billChange).filter((c): c is BillChange => c !== null));
          skip += rows.length;
          if (rows.length < PAGE) completed = true;
          else if (skip >= cap) over = true;
        }
        let skipped = false;
        if (over) {
          if (feed === 'bill') return 'mass';
          const width = to.getTime() - from.getTime();
          if (!slice || width > SLICE_MIN_MS) {
            // Read it again in slices, narrower each time it is still too full (rows already kept stay: they are real).
            await save({
              stockTo: null,
              stockSkip: 0,
              stockSliceUntil: slice ? slice.until : to,
              stockSliceMs: slice ? Math.max(SLICE_MIN_MS, Math.floor(width / 2)) : SLICE_START_MS,
            });
            continue;
          }
          // One minute holding more rows than staff could make: an ERP batch re-stamp, left to the next snapshot.
          skipped = true;
          completed = true;
          out.skippedSlices.push(`${from.toISOString()}/${to.toISOString()}`);
          this.log.warn(`stock delta: skipped ${fmLiteral(from)}..${fmLiteral(to)} (more than ${cap} stock rows, ERP batch re-stamp)`);
        }
        if (!completed) {
          await save(feed === 'stock' ? { stockTo: to, stockSkip: skip } : { billTo: to, billSkip: skip });
          break;
        }
        out.completedTo = to.toISOString();
        // A plain window is read again from a little before its end; slices follow each other; never back into a skipped minute.
        const skippedTo = feed === 'stock' ? (skipped ? to : state.stockSkippedTo) : null;
        const next = new Date(Math.max(to.getTime() - OVERLAP_MS, skippedTo?.getTime() ?? 0));
        const sliced = slice !== null && to.getTime() < slice.until.getTime();
        let data: Prisma.ErpStockDeltaStateUpdateInput;
        if (feed === 'bill') data = { billFrom: next, billTo: null, billSkip: 0, billDone: to };
        else
          data = {
            stockFrom: sliced ? to : next,
            stockTo: null,
            stockSkip: 0,
            stockDone: to,
            stockSliceUntil: sliced ? slice.until : null,
            stockSliceMs: sliced ? (skipped ? SLICE_MIN_MS : Math.min(SLICE_MAX_MS, slice.ms * 2)) : null,
            ...(skipped ? { stockSkippedTo: to } : {}),
          };
        const saved = await save(data);
        // Both feeds complete up to the older of the two ends.
        const readUpTo =
          saved.stockDone && saved.billDone
            ? new Date(Math.min(saved.stockDone.getTime(), saved.billDone.getTime()))
            : null;
        await save({ readUpTo });
        if (!sliced) break;
      }
    } finally {
      out.ms += Date.now() - started;
    }
    return 'ok';
  }

  /** Keeps a stock row only when it is not older than what SES has for that serial. */
  private async keepStock(changes: StockChange[]): Promise<void> {
    if (!changes.length) return;
    const at = new Date();
    const values = changes.map(
      (c) =>
        Prisma.sql`(${c.sn}, ${c.status?.slice(0, 32) ?? null}, ${c.erpBranchId}, ${c.upc}, ${c.qty}, ${c.at}, ${c.createdAt}, ${at})`,
    );
    // MySQL applies the assignments left to right: the condition reads the old stockModAt until the last one.
    await this.prisma.$executeRaw`
      INSERT INTO ErpStockUnit (sn, status, erpBranchId, upc, qty, stockModAt, stockCreatedAt, updatedAt)
      VALUES ${Prisma.join(values)}
      ON DUPLICATE KEY UPDATE
        status = IF(stockModAt IS NULL OR VALUES(stockModAt) >= stockModAt, VALUES(status), status),
        erpBranchId = IF(stockModAt IS NULL OR VALUES(stockModAt) >= stockModAt, VALUES(erpBranchId), erpBranchId),
        upc = IF(stockModAt IS NULL OR VALUES(stockModAt) >= stockModAt, VALUES(upc), upc),
        qty = IF(stockModAt IS NULL OR VALUES(stockModAt) >= stockModAt, VALUES(qty), qty),
        stockCreatedAt = IF(stockModAt IS NULL OR VALUES(stockModAt) >= stockModAt, VALUES(stockCreatedAt), stockCreatedAt),
        stockModAt = IF(stockModAt IS NULL OR VALUES(stockModAt) >= stockModAt, VALUES(stockModAt), stockModAt),
        updatedAt = VALUES(updatedAt)`;
  }

  /** Keeps a bill line only when it is not older than the bill line SES has for that serial. */
  private async keepBill(changes: BillChange[]): Promise<void> {
    if (!changes.length) return;
    const at = new Date();
    const values = changes.map((c) => Prisma.sql`(${c.sn}, ${c.billNo}, ${c.billStatus}, ${c.at}, ${c.createdAt}, ${at})`);
    await this.prisma.$executeRaw`
      INSERT INTO ErpStockUnit (sn, billNo, billStatus, billModAt, billCreatedAt, updatedAt)
      VALUES ${Prisma.join(values)}
      ON DUPLICATE KEY UPDATE
        billNo = IF(billModAt IS NULL OR VALUES(billModAt) >= billModAt, VALUES(billNo), billNo),
        billStatus = IF(billModAt IS NULL OR VALUES(billModAt) >= billModAt, VALUES(billStatus), billStatus),
        billCreatedAt = IF(billModAt IS NULL OR VALUES(billModAt) >= billModAt, VALUES(billCreatedAt), billCreatedAt),
        billModAt = IF(billModAt IS NULL OR VALUES(billModAt) >= billModAt, VALUES(billModAt), billModAt),
        updatedAt = VALUES(updatedAt)`;
  }

  async status(): Promise<DeltaStatus> {
    const [state, units, adjusted, settled] = await Promise.all([
      this.prisma.erpStockDeltaState.findUnique({ where: { id: 1 } }),
      this.prisma.erpStockUnit.count(),
      this.prisma.branchInventory.count({ where: { erpDelta: { not: 0 }, erpDeltaBase: { not: null } } }),
      deltaSettledAt(this.prisma, this.config),
    ]);
    return {
      mode: this.mode(),
      configured: this.configured(),
      minutes: this.minutes(),
      baseAsOf: iso(state?.baseAsOf),
      readUpTo: iso(state?.readUpTo),
      inUse: settled !== null,
      untrusted: state?.untrusted ?? null,
      pausedUntil: state?.pausedUntil && state.pausedUntil > new Date() ? state.pausedUntil.toISOString() : null,
      lastRunAt: iso(state?.lastRunAt),
      lastOkAt: iso(state?.lastOkAt),
      lastError: state?.lastError ?? null,
      lastSummary: state?.lastSummary ?? null,
      units,
      rowsAdjusted: adjusted,
      slicingUntil: iso(state?.stockSliceUntil),
      skippedTo: iso(state?.stockSkippedTo),
    };
  }
}
