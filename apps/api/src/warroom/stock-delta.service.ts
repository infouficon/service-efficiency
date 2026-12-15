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
 * failure, nothing around warroom's pulls, and a window holding more than `BACKLOG_CAP` rows (a mass re-stamp such as the
 * ERP's database recovery of 2026-09-22) stops the delta until the next snapshot.
 */
export type DeltaMode = 'off' | 'shadow' | 'on';

const TICK_MS = 60_000;
const DEFAULT_MINUTES = 2;
/** Each window starts this much before the end of the last one: rows committed late, or read mid-change, are read again. */
const OVERLAP_MS = 5 * 60_000;
/** A first run (or a run after a new snapshot) starts this long before the snapshot time. */
const BEFORE_SNAPSHOT_MS = 30 * 60_000;
const PAGE = 500;
const PAGES_PER_RUN = 6;
export const BACKLOG_CAP = 20_000;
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

export function windowQuery(feed: Feed, from: Date, to: Date, skip: number): string {
  const filter = `_ModificationTimestamp ge ${fmLiteral(from)} and _ModificationTimestamp lt ${fmLiteral(to)}`;
  return `$filter=${encode(filter)}&$select=${FEEDS[feed].select}&$top=${PAGE}${skip > 0 ? `&$skip=${skip}` : ''}`;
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
  /** Rows one window may hold before the delta gives up until the next snapshot (lowered in tests). */
  backlogCap = BACKLOG_CAP;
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
    this.timer = setInterval(() => void this.tick(), TICK_MS);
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
    const empty = (): FeedRun => ({ requests: 0, rows: 0, ms: 0, completedTo: null });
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
                billFrom: start,
                billTo: null,
                billSkip: 0,
                billDone: null,
                readUpTo: null,
              }
            : {}),
        },
      });
    }

    if (!state.untrusted) {
      const cfg = this.erp() as ErpConfig;
      for (const feed of ['stock', 'bill'] as const) {
        const done = await this.readFeed(cfg, feed, now, summary[feed]);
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

    const writes = [...adj.byKey].map(([k, v]) => {
      const [branchId, skuId] = k.split('\u0000');
      return { branchId, skuId, v };
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE BranchInventory SET erpDelta = 0, erpDeltaBase = ${applied} WHERE erpAsOf = ${applied}`;
      await tx.$executeRaw`
        UPDATE BranchInventory SET erpDelta = NULL, erpDeltaBase = NULL
         WHERE erpDeltaBase IS NOT NULL AND (erpAsOf IS NULL OR erpAsOf <> ${applied})`;
      for (const w of writes) {
        const n = await tx.$executeRaw`
          UPDATE BranchInventory SET erpDelta = ${w.v}
           WHERE branchId = ${w.branchId} AND skuId = ${w.skuId} AND erpAsOf = ${applied}`;
        if (n > 0) {
          summary.rowsAdjusted += 1;
          if (w.v > 0) summary.unitsAdded += w.v;
          else summary.unitsRemoved -= w.v;
        }
      }
    });
    return summary;
  }

  /**
   * Reads at most `PAGES_PER_RUN` pages of one feed's current window, keeps what it saw, and moves the window on when it was read
   * to the end. `mass` when the window holds more than `BACKLOG_CAP` rows.
   */
  private async readFeed(cfg: ErpConfig, feed: Feed, now: Date, out: FeedRun): Promise<'ok' | 'mass'> {
    const state = await this.prisma.erpStockDeltaState.findUniqueOrThrow({ where: { id: 1 } });
    const at = feed === 'stock'
      ? { from: state.stockFrom, to: state.stockTo, skip: state.stockSkip }
      : { from: state.billFrom, to: state.billTo, skip: state.billSkip };
    if (!at.from) throw new Error(`stock delta: ${feed} window has no start`);
    const from = at.from;
    const to = at.to ?? now;
    let skip = at.skip;
    const started = Date.now();
    let completed = false;
    for (let page = 0; page < PAGES_PER_RUN; page += 1) {
      const query = windowQuery(feed, from, to, skip);
      const rows = (await onProductionFmp(() => odataRows(cfg, FEEDS[feed].entity, query, TIMEOUT_MS, 1))) as Record<
        string,
        unknown
      >[];
      out.requests += 1;
      out.rows += rows.length;
      if (feed === 'stock') await this.keepStock(rows.map(stockChange).filter((c): c is StockChange => c !== null));
      else await this.keepBill(rows.map(billChange).filter((c): c is BillChange => c !== null));
      skip += rows.length;
      if (rows.length < PAGE) {
        completed = true;
        break;
      }
      if (skip >= this.backlogCap) {
        out.ms += Date.now() - started;
        return 'mass';
      }
    }
    out.ms += Date.now() - started;
    const next = new Date(to.getTime() - OVERLAP_MS);
    let data: Prisma.ErpStockDeltaStateUpdateInput;
    if (feed === 'stock')
      data = completed
        ? { stockFrom: next, stockTo: null, stockSkip: 0, stockDone: to }
        : { stockTo: to, stockSkip: skip };
    else
      data = completed
        ? { billFrom: next, billTo: null, billSkip: 0, billDone: to }
        : { billTo: to, billSkip: skip };
    if (completed) out.completedTo = to.toISOString();
    const saved = await this.prisma.erpStockDeltaState.update({ where: { id: 1 }, data });
    // Both feeds complete up to the older of the two ends.
    const readUpTo =
      saved.stockDone && saved.billDone
        ? new Date(Math.min(saved.stockDone.getTime(), saved.billDone.getTime()))
        : null;
    await this.prisma.erpStockDeltaState.update({ where: { id: 1 }, data: { readUpTo } });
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
    };
  }
}
