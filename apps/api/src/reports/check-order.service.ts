import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { erpConfigFrom, odataRows, type ErpConfig } from '../erp/erp-sync.service';
import { onProductionFmp, quietWindow, WARROOM_SLOTS } from '../warroom/serial-check.service';
import { fmInstant, fmLiteral } from '../warroom/stock-delta.service';
import { safeMessage } from '../warroom/warroom-sync.service';

/**
 * D217: when the sale really ends.
 *
 * After the bill, staff set the device up for the customer, who then signs FileMaker's goods-receipt form (แบบฟอร์มตรวจรับสินค้า,
 * layout `check order`, on FileMaker Go) and confirms. FileMaker's script `psos : print check order from staff` stores the signed
 * PDF and sets `POS_front_sale.checkorderStatus = "complete"` and `checkorderTS` (server time). SES reads those two fields for its
 * own bills and keeps the time as `CustomerSession.checkOrderSignedAt`; nothing changes in FileMaker. Not every bill uses the
 * form (2026-12-22: 67 of 284 complete bills, none online), so a bill without a signature is normal.
 *
 * Reading, like the stock delta (D209): only while some bought session of the last 24 hours has a bill number and no signature,
 * every `CHECK_ORDER_MINUTES` (10), one request at a time on the shared FileMaker turn, never around warroom's pulls, no retry and
 * 10 minutes' pause after a failure. Both filters are indexed: `_CreationTimestamp` from the oldest waiting bill, and
 * `_ModificationTimestamp` since the last read (overlapped), which the signature moves. Once an hour the second is left out, so a
 * session that got its bill number after the signature is still found. The first run outside shop hours also reads back
 * `BACKFILL_DAYS` days, once: a `Setting` row claims it (`running:`, so two containers never both run it) and marks it `done:`;
 * a claim left `running` by a process that died is taken again after `STALE_CLAIM_MS`. `CHECK_ORDER_SYNC=off` turns it all off.
 */
const TICK_MS = 60_000;
const DEFAULT_MINUTES = 10;
/** A bill without a signature this long after the session started is taken as one that never used the form. */
const HORIZON_MS = 24 * 3600_000;
const BACKFILL_DAYS = 40;
const BACKFILL_SETTING = 'checkOrderBackfill';
/** A back-fill claim still `running` this long after it was taken belongs to a process that died. */
const STALE_CLAIM_MS = 30 * 60_000;
/** The bill header is created a little before SES hears of the bill. */
const BEFORE_BILL_MS = 30 * 60_000;
/** Each read starts this much before the end of the last one: late commits, clocks apart. */
const OVERLAP_MS = 5 * 60_000;
const FULL_EVERY_MS = 60 * 60_000;
const PAGE = 500;
const PAGES = 4;
const BACKFILL_PAGES = 60;
const TIMEOUT_MS = 10_000;
const PAUSE_MS = 10 * 60_000;
/** A signature from well before the bill is not this bill's. */
const EARLY_MS = 5 * 60_000;
/** Shop hours (Bangkok, minutes): the back-fill waits until they are over, and does not start in the half hour before opening. */
const SHOP_OPEN = 9 * 60;
const SHOP_CLOSE = 22 * 60;
const BACKFILL_LAST_START = SHOP_OPEN - 30;

export interface CheckOrderRun {
  backfill: boolean;
  /** bought sessions with a bill number and no signature, in the horizon */
  waiting: number;
  full: boolean;
  requests: number;
  rows: number;
  /** sessions that got their signature in this run */
  signed: number;
  ms: number;
}

/** As the stock delta: values encoded, but `:` `,` `'` kept as FileMaker wants them; the `$` of the options stays literal. */
const encode = (v: string) =>
  encodeURIComponent(v).replace(/%3A/g, ':').replace(/%2C/g, ',').replace(/%27/g, "'");

/** One page of bill headers: created since `createdFrom`, and (unless a full read) modified since `modifiedFrom`. */
export function checkOrderQuery(createdFrom: Date, modifiedFrom: Date | null, skip: number, top = PAGE): string {
  const modified = modifiedFrom ? ` and _ModificationTimestamp ge ${fmLiteral(modifiedFrom)}` : '';
  const filter = `_CreationTimestamp ge ${fmLiteral(createdFrom)}${modified}`;
  return `$filter=${encode(filter)}&$select=bill_disp,checkorderStatus,checkorderTS&$top=${top}${skip > 0 ? `&$skip=${skip}` : ''}`;
}

/** Bill number -> when its goods-receipt form was signed, for the rows whose form is complete. */
export function signedTimes(rows: Record<string, unknown>[]): Map<string, Date> {
  const out = new Map<string, Date>();
  for (const row of rows) {
    const bill = typeof row.bill_disp === 'string' ? row.bill_disp.trim() : '';
    const status = typeof row.checkorderStatus === 'string' ? row.checkorderStatus.trim().toLowerCase() : '';
    const at = fmInstant(row.checkorderTS);
    if (bill && status === 'complete' && at) out.set(bill, at);
  }
  return out;
}

/** Whether the back-fill may start now: after closing, and not in the half hour before opening (Bangkok). */
function backfillHours(at: Date): boolean {
  const minutes = (at.getUTCHours() * 60 + at.getUTCMinutes() + 7 * 60) % 1440;
  return minutes >= SHOP_CLOSE || minutes < BACKFILL_LAST_START;
}

@Injectable()
export class CheckOrderService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger('CheckOrder');
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private lastStart = 0;
  private pausedUntil = 0;
  /** Where the last read ended (null: the next one is a full read) and when the last full read ran. */
  private readTo: Date | null = null;
  private fullAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  enabled(): boolean {
    const off = (this.config.get<string>('CHECK_ORDER_SYNC') ?? '').trim().toLowerCase() === 'off';
    return !off && erpConfigFrom(this.config) !== null;
  }
  minutes(): number {
    const n = Number((this.config.get<string>('CHECK_ORDER_MINUTES') ?? '').trim() || DEFAULT_MINUTES);
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : DEFAULT_MINUTES;
  }

  onApplicationBootstrap(): void {
    if (!this.enabled()) return;
    this.timer = setInterval(
      () => void this.tick().catch((error: unknown) => this.log.error(`check order run crashed: ${safeMessage(error)}`)),
      TICK_MS,
    );
    this.timer.unref();
    this.log.log(`Check order: every ${this.minutes()} min`);
  }
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now = new Date()): Promise<void> {
    if (this.running || !this.enabled()) return;
    if (now.getTime() - this.lastStart < this.minutes() * 60_000 - 5_000) return;
    if (now.getTime() < this.pausedUntil) return;
    if (quietWindow(now, this.config.get<string>('SERIAL_CHECK_QUIET') ?? WARROOM_SLOTS)) return;
    this.running = true;
    this.lastStart = now.getTime();
    try {
      await this.runOnce(now);
    } catch (error) {
      this.pausedUntil = now.getTime() + PAUSE_MS;
      this.log.warn(`check order read failed: ${safeMessage(error)}; pausing for 10 minutes`);
    } finally {
      this.running = false;
    }
  }

  /** One read (the schedule's guards are in `tick`). */
  async runOnce(now = new Date()): Promise<CheckOrderRun> {
    const claim = backfillHours(now) ? await this.claimBackfill(now) : null;
    try {
      const run = await this.read(now, claim !== null);
      if (claim) await this.prisma.setting.updateMany({ where: { name: BACKFILL_SETTING, value: claim }, data: { value: `done:${now.toISOString()}` } });
      return run;
    } catch (error) {
      if (claim) await this.prisma.setting.deleteMany({ where: { name: BACKFILL_SETTING, value: claim } });
      throw error;
    }
  }

  /** Takes the one-time back-fill (creating its row wins; a stale `running` claim is dropped first). Null: done or taken. */
  private async claimBackfill(now: Date): Promise<string | null> {
    const row = await this.prisma.setting.findUnique({ where: { name: BACKFILL_SETTING } });
    if (row?.value.startsWith('done:')) return null;
    if (row) {
      if (row.updatedAt.getTime() > Date.now() - STALE_CLAIM_MS) return null;
      await this.prisma.setting.deleteMany({ where: { name: BACKFILL_SETTING, value: row.value } });
      this.log.warn('check order: a back-fill claim was left running (process stopped?); taking it again');
    }
    const claim = `running:${now.toISOString()}`;
    return this.prisma.setting.create({ data: { name: BACKFILL_SETTING, value: claim } }).then(
      () => claim,
      () => null,
    );
  }

  private async read(now: Date, backfill: boolean): Promise<CheckOrderRun> {
    const horizon = new Date(now.getTime() - (backfill ? BACKFILL_DAYS * 86_400_000 : HORIZON_MS));
    const waiting = await this.prisma.customerSession.findMany({
      where: {
        state: 'COMPLETED',
        checkOrderSignedAt: null,
        customerWalkInAt: { gte: horizon },
        // an empty bill number can never match a bill: it would keep the read going all day
        AND: [{ posBillNo: { not: null } }, { posBillNo: { not: '' } }],
      },
      select: { id: true, posBillNo: true, customerWalkInAt: true, posBillOpenedAt: true, billOpenedAt: true },
    });
    const full = backfill || !this.readTo || now.getTime() - this.fullAt >= FULL_EVERY_MS;
    const run: CheckOrderRun = { backfill, waiting: waiting.length, full, requests: 0, rows: 0, signed: 0, ms: 0 };
    if (!waiting.length) {
      this.readTo = now;
      return run;
    }

    const billAt = (s: (typeof waiting)[number]) => s.posBillOpenedAt ?? s.billOpenedAt ?? s.customerWalkInAt;
    const createdFrom = new Date(Math.min(...waiting.map((s) => billAt(s).getTime())) - BEFORE_BILL_MS);
    const modifiedFrom = full ? null : new Date((this.readTo as Date).getTime() - OVERLAP_MS);
    const cfg = erpConfigFrom(this.config) as ErpConfig;
    const pages = backfill ? BACKFILL_PAGES : PAGES;
    const signed = new Map<string, Date>();
    const started = Date.now();
    let complete = false;
    for (let skip = 0; run.requests < pages; skip += PAGE) {
      const query = checkOrderQuery(createdFrom, modifiedFrom, skip);
      run.requests += 1;
      const rows = (await onProductionFmp(() => odataRows(cfg, 'POS_front_sale', query, TIMEOUT_MS, 1))) as Record<string, unknown>[];
      run.rows += rows.length;
      for (const [bill, at] of signedTimes(rows)) signed.set(bill, at);
      if (rows.length < PAGE) {
        complete = true;
        break;
      }
    }
    run.ms = Date.now() - started;

    for (const s of waiting) {
      const at = signed.get((s.posBillNo as string).trim());
      if (!at || at.getTime() < billAt(s).getTime() - EARLY_MS) continue;
      const done = await this.prisma.customerSession.updateMany({
        where: { id: s.id, checkOrderSignedAt: null },
        data: { checkOrderSignedAt: at },
      });
      run.signed += done.count;
    }

    // An unfinished read (FileMaker re-stamping bills by the thousand) moves on anyway; the next read is a full one.
    this.readTo = now;
    this.fullAt = full && complete ? now.getTime() : complete ? this.fullAt : 0;
    const what = `${run.requests} request(s), ${run.rows} rows in ${run.ms} ms, ${run.signed} newly signed of ${run.waiting} waiting`;
    if (complete) this.log.log(`check order${backfill ? ' back-fill' : full ? ' full read' : ''}: ${what}`);
    else this.log.warn(`check order: more than ${pages * PAGE} bill headers to read (${what}); moving on, next read is a full one`);
    return run;
  }
}
