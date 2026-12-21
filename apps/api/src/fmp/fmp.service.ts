import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { loadPaymentTypes, orderView, type OrderViewSource } from '../sessions/order-view';
import { SettingsService, type FmpPushMode } from '../settings/settings.service';

/**
 * What `enqueue` needs of a session: the order view plus its branch, its outcome (an ended order is never billed) and its
 * events (D123: how many times STOCK sent it, and why it came back).
 */
export type FmpSession = OrderViewSource & {
  id: string;
  branch: { code: string; name: string };
  outcome?: string | null;
  events: { eventType: string; metadata: Prisma.JsonValue | null }[];
};

/** D123: the messages that take an order's held bill away in FileMaker (and free its serials) instead of opening one. */
export type FmpReleaseEvent = 'RETURNED_TO_STOCK' | 'CANCELLED';

/** "reason: other reason" as staff gave it ("อื่น ๆ" alone says nothing, so only the other reason then); null when empty. */
function reasonText(metadata: Prisma.JsonValue | null | undefined): string | null {
  const m = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? (metadata as Record<string, unknown>) : {};
  const reason = typeof m.reason === 'string' ? m.reason.trim() : '';
  const other = typeof m.otherReason === 'string' ? m.otherReason.trim() : '';
  const text = reason === 'อื่น ๆ' ? other : [reason, other].filter(Boolean).join(': ');
  return text ? text.slice(0, 200) : null;
}

/**
 * D123: the held bill's revision, so FileMaker keeps one bill per order through a send-back. `revision` = how many times STOCK
 * has sent the order to the cashier (1 the first time; a release names the revision it takes away). `revisionNote` = why the
 * order was sent back (on a release, and on every send after the first) or why it was cancelled; null otherwise.
 */
export function fmpRevision(session: Pick<FmpSession, 'events'>, event: string): { revision: number; revisionNote: string | null } {
  const sends = session.events.filter((e) => e.eventType === 'STOCK_SENT_TO_CASHIER').length;
  const last = (type: string) => [...session.events].reverse().find((e) => e.eventType === type);
  const revision = Math.max(1, sends);
  const revisionNote =
    event === 'CANCELLED'
      ? reasonText(last('CUSTOMER_CANCELLED')?.metadata)
      : event === 'RETURNED_TO_STOCK' || sends > 1
        ? reasonText(last('CASHIER_REJECTED')?.metadata)
        : null;
  return { revision, revisionNote };
}
type Outbox = Pick<PrismaService, 'fmpOutbox' | 'fmpLog' | 'paymentMethod' | 'setting'> | Prisma.TransactionClient;

/**
 * D130: the two FileMaker servers SES can send to. `PRODUCTION` reads `FMP_*`, `UAT` reads `FMP_UAT_*` (layout, field and script
 * default to production's). A queued message keeps its target; `NONE` marks one ADMIN's switch held back (status `skipped`).
 */
export type FmpTarget = 'PRODUCTION' | 'UAT';
const RELEASE_EVENTS: readonly string[] = ['RETURNED_TO_STOCK', 'CANCELLED'];
/** D123: the stages before the cashier: an order resent from there was sent back to stock (its held bill must go). */
const AT_STOCK = ['STOCK_REQUESTED', 'SEARCHING', 'FOUND'];

/** Minutes to wait before attempt 2, 3, … (attempt 1 is at once); after the last one the message is `failed` until an ADMIN retries it. */
const BACKOFF_MINUTES = [1, 2, 5, 10, 20, 30, 60];
export const FMP_MAX_ATTEMPTS = BACKOFF_MINUTES.length + 1;
const TICK_DEFAULT_SECONDS = 10;
const BATCH = 20;
const STALE_SENDING_MS = 5 * 60_000;
const HTTP_TIMEOUT_MS = 15_000;
/** D96: a create / update that runs the FileMaker script waits longer: the script looks every serial number up in a large table. */
const SCRIPT_TIMEOUT_MS = 60_000;
/** The admin log (D90): how long a row is kept, how often the worker clears the old ones, and the longest body kept per row. */
const LOG_KEEP_DAYS = 90;
const PRUNE_EVERY_MS = 6 * 3_600_000;
const BODY_MAX = 8000;
/** The version of the message contract; the FileMaker script refuses any other (D92). Raised only when a field changes meaning. */
export const FMP_MESSAGE_VERSION = 1;
/** `2026-10-29T17:31:31+07:00`: the time in Thailand with its offset. */
export function bangkokIso(date: Date): string {
  return `${new Date(date.getTime() + 7 * 3_600_000).toISOString().slice(0, 19)}+07:00`;
}
/** Where FileMaker reports back (the route is in fmp.controller.ts); shown in the log. */
export const FMP_CALLBACK_PATH = '/api/integrations/fmp/callback';

interface FmpConfig {
  target: FmpTarget;
  base: string;
  database: string;
  user: string;
  password: string;
  layout: string;
  field: string;
  script: string | null;
}
interface FmResponse {
  status: number;
  code: string;
  message: string;
  response: Record<string, unknown>;
}
/** What one Data API call is for, so its log row says so: Thai wording, the order it belongs to, the body sent. */
interface Trace {
  kind: 'login' | 'create' | 'update' | 'find' | 'logout';
  what: string;
  batchId: string;
  outboxId?: string;
  reference?: string;
  request?: string;
}
/** One row of the admin log (D90). */
interface LogEntry {
  direction: 'OUT' | 'IN' | 'SES';
  kind: string;
  ok: boolean;
  summary: string;
  batchId?: string | null;
  outboxId?: string | null;
  reference?: string | null;
  method?: string | null;
  path?: string | null;
  httpStatus?: number | null;
  fmCode?: string | null;
  durationMs?: number | null;
  request?: string | null;
  response?: string | null;
}

const PERSONAL_KEY = /phone|tel|mobile|msisdn/i;
const cut = (text: string) => (text.length > BODY_MAX ? `${text.slice(0, BODY_MAX)}…[ตัด]` : text);
/** `0812345678` -> `******5678`: enough to tell two customers apart, not enough to call one. */
export function maskPhone(value: string | number): string {
  const text = String(value);
  return text.length <= 4 ? '*'.repeat(text.length) : '*'.repeat(text.length - 4) + text.slice(-4);
}
/** A JSON text for the log: every phone-like value masked. Not JSON: kept as it is (cut), it is FileMaker's own words. */
export function maskedJson(value: unknown): string {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === 'object')
      return Object.fromEntries(
        Object.entries(node).map(([k, v]) => [k, PERSONAL_KEY.test(k) && (typeof v === 'string' || typeof v === 'number') ? maskPhone(v) : walk(v)]),
      );
    return node;
  };
  let parsed: unknown = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return cut(value);
    }
  }
  return cut(JSON.stringify(walk(parsed)));
}
/** A response body for the log: the Data API session token is the only secret it can carry. */
const redactToken = (text: string) => text.replace(/("token"\s*:\s*")[^"]*(")/gi, '$1[redacted]$2');

const pickText = (source: Record<string, unknown>, keys: string[], max = 255): string | null => {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      const text = String(value).trim();
      if (text) return text.slice(0, max);
    }
  }
  return null;
};

/**
 * D95: what the FileMaker `ses` script answered (its result is JSON: `{ok, code, sesID, saleID, lines, message}`), as the status the
 * admin page shows. `ALREADY_DONE` on a message that UPDATED an existing record means the bill was opened from an earlier send, so
 * the serial numbers just sent were not used: that is not a success for the people looking at SES. Not JSON: null (nothing to say).
 */
export function scriptVerdict(result: string, wasUpdate: boolean): { status: 'success' | 'error'; message: string } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(result);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || typeof (parsed as { ok?: unknown }).ok !== 'boolean') return null;
  const r = parsed as { ok: boolean; code?: unknown; message?: unknown; saleID?: unknown; lines?: unknown };
  const code = typeof r.code === 'string' ? r.code : '';
  const sale = r.saleID !== undefined && r.saleID !== null && String(r.saleID) !== '' ? ` saleID ${String(r.saleID)}` : '';
  const lines = typeof r.lines === 'number' ? ` (${r.lines} รายการ)` : '';
  const message = typeof r.message === 'string' && r.message ? `: ${r.message}` : '';
  if (r.ok && code === 'ALREADY_DONE' && wasUpdate)
    return { status: 'error', message: `ALREADY_DONE${sale}: FMP เปิดบิลจากการส่งครั้งก่อนไปแล้ว SN ที่ส่งครั้งนี้ไม่ถูกใช้ (ต้องยกเลิกบิลพักเดิมใน FMP ก่อน)`.slice(0, 255) };
  return { status: r.ok ? 'success' : 'error', message: `${code || (r.ok ? 'OK' : 'ERROR')}${sale}${lines}${message}`.slice(0, 255) };
}

/**
 * D129: the `ses` script answered IN_PROGRESS: FileMaker is still opening this order's bill from an earlier message (v4.2 lets a
 * stuck run go after 5 minutes). Nothing was done with this message, so it is sent again on the normal back-off, not marked done.
 */
export function scriptIsBusy(result: string | null): boolean {
  if (!result) return false;
  try {
    const parsed = JSON.parse(result) as { ok?: unknown; code?: unknown } | null;
    return !!parsed && parsed.ok === false && parsed.code === 'IN_PROGRESS';
  } catch {
    return false;
  }
}

/** D141: did the `ses` script itself refuse this message (`ok: false` in its answer)? */
function scriptRefused(result: string | null): boolean {
  if (!result) return false;
  try {
    return (JSON.parse(result) as { ok?: unknown } | null)?.ok === false;
  } catch {
    return false;
  }
}

/** One serial number as the `ses` script v3.3 checked it (D119). */
export interface SnCheck {
  sn: string;
  partNo: string | null;
  /** FileMaker has the unit at all */
  found: boolean;
  /** it went onto the held bill (passed every check) */
  written: boolean;
  /** why not (SN_NOT_FOUND, SN_WRONG_BRANCH, SN_MODEL_MISMATCH, ...); null when written */
  code: string | null;
  model: string | null;
  upc: string | null;
  status: string | null;
  branch: string | null;
  name: string | null;
  /** FileMaker's Price_Sell; kept for the record only (SES shows no prices, D58) */
  price: number | null;
}
const SN_CHECK_MAX = 100;

/**
 * D119: the `snCheck` array of the script's answer, cleaned: only objects with a serial number, every text trimmed and cut to
 * its column-ish length, at most 100. Not JSON, no array, or nothing usable: null.
 */
export function parseSnCheck(result: string | null): SnCheck[] | null {
  if (!result) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(result);
  } catch {
    return null;
  }
  const list = (parsed as { snCheck?: unknown } | null)?.snCheck;
  if (!Array.isArray(list)) return null;
  const textOf = (v: unknown, max: number) => {
    if (v === null || v === undefined) return null;
    const t = String(v).replace(/[\r\n]+/g, ' ').trim();
    return t ? t.slice(0, max) : null;
  };
  const out: SnCheck[] = [];
  for (const item of list.slice(0, SN_CHECK_MAX)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const sn = textOf(r.sn, 64);
    if (!sn) continue;
    const written = r.written === true || r.written === 1;
    const price = typeof r.price === 'number' && Number.isFinite(r.price) ? r.price : null;
    out.push({
      sn,
      partNo: textOf(r.partNo, 40),
      found: r.found === true || r.found === 1,
      written,
      code: written ? null : textOf(r.code, 40) ?? 'NOT_WRITTEN',
      model: textOf(r.model, 40),
      upc: textOf(r.upc, 32),
      status: textOf(r.status, 32),
      branch: textOf(r.branch, 16),
      name: textOf(r.name, 200),
      price,
    });
  }
  return out.length ? out : null;
}


/**
 * D141: which FileMaker sent a request, by the bearer key it used. `key` is the door's key; `uatKey` is the test FileMaker's own
 * key (32 characters at least, and not the same as `key`), when one is set. Returns `undefined` for a wrong key; `null` when the
 * key is right but the two FileMakers share it (no UAT key set), so SES cannot tell which one is calling; otherwise the FileMaker.
 * Compared in constant time.
 */
export function keySource(given: string, key: string, uatKey: string): FmpTarget | null | undefined {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));
  const separate = uatKey.length >= 32 && !same(uatKey, key);
  if (same(given, key)) return separate ? 'PRODUCTION' : null;
  if (separate && same(given, uatKey)) return 'UAT';
  return undefined;
}

/** D116 / D140: why an order's latest FileMaker message needs a person. */
export type FmpAttentionKind = 'failed' | 'stuck' | 'ack-error' | 'sn-skipped';
export const FMP_STUCK_MINUTES = 10;

/**
 * D116 / D140: the one rule for "this order's FileMaker side needs a person", from the order's LATEST message: delivery failed;
 * still waiting to go after `stuckMinutes`; FileMaker answered with an error; or the bill opened without some serials (the cashier
 * scans them in). Admin's "ออเดอร์ที่ต้องดู" and the red queue cards both ask this, so they never disagree. A failed delivery wins
 * over any answer on the row (an answer there came on the callback door, not from this delivery).
 */
export function fmpAttentionKind(
  row: { status: string; ackStatus: string | null; snCheck: unknown; createdAt: Date },
  now = Date.now(),
  stuckMinutes = FMP_STUCK_MINUTES,
): FmpAttentionKind | null {
  if (row.status === 'failed') return 'failed';
  if ((row.status === 'pending' || row.status === 'sending') && now - row.createdAt.getTime() >= stuckMinutes * 60_000) return 'stuck';
  if (row.ackStatus === 'error') return 'ack-error';
  if (row.ackStatus === 'success' && ((row.snCheck as SnCheck[] | null) ?? []).some((c) => !c.written)) return 'sn-skipped';
  return null;
}

/** What FileMaker says it did: `status` "success" / "error" (or a boolean). Anything else is kept as `reported`. */
export function ackStatusOf(body: Record<string, unknown>): 'success' | 'error' | 'reported' {
  for (const key of ['status', 'result', 'state', 'success', 'ok']) {
    const value = body[key];
    if (value === true) return 'success';
    if (value === false) return 'error';
    if (typeof value !== 'string') continue; // a number is ambiguous (FileMaker's 0 means "no error"): never guessed
    const word = value.trim().toLowerCase();
    if (/^(true|ok|success|succeeded|successful|done|complete|completed|สำเร็จ|เรียบร้อย)$/.test(word)) return 'success';
    if (/^(false|error|fail|failed|failure|ผิดพลาด|ไม่สำเร็จ|ล้มเหลว)$/.test(word)) return 'error';
  }
  return 'reported';
}

/**
 * The time FileMaker sends with a report. Understood: ISO 8601 with an offset or `Z`, the same without one (read as Bangkok
 * time, `YYYY-MM-DD HH:mm:ss` too), and epoch seconds / milliseconds. FileMaker's own `MM/DD/YYYY` text is NOT guessed (day and
 * month are ambiguous): null, and the text stays visible in the log.
 */
export function parseFmpTime(text: string): Date | null {
  const t = text.trim();
  if (/^\d{10}$/.test(t)) return new Date(Number(t) * 1000);
  if (/^\d{13}$/.test(t)) return new Date(Number(t));
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)(Z|[+-]\d{2}:?\d{2})?$/.exec(t);
  if (!m) return null;
  const zone = !m[3] ? '+07:00' : m[3] === 'Z' ? 'Z' : m[3].replace(/^([+-]\d{2})(\d{2})$/, '$1:$2');
  const date = new Date(`${m[1]}T${m[2]}${zone}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * SES -> FileMaker (D88). When an order reaches the cashier SES writes a row of `FmpOutbox` in the same transaction; a worker
 * creates one record per row in the `ses` layout of the UFService database through the FileMaker Data API, putting the order
 * (the very same view the U•POS door serves, `orderView`) as JSON text into the `ses_body` field. Per batch: one login, the
 * sends, one logout (FileMaker is slow to drop idle tokens). Retries with a back-off; at-least-once, so FileMaker dedupes by
 * `outboxId`. Nothing happens until `FMP_HOST`, `FMP_DATABASE`, `FMP_USER` and `FMP_PASSWORD` are set. Credentials are never logged.
 */
@Injectable()
export class FmpService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger('Fmp');
  private timer: ReturnType<typeof setInterval> | null = null;
  private first: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private lastPrune = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly settings: SettingsService,
  ) {}

  private get(name: string): string {
    return (this.config.get<string>(name) ?? '').trim();
  }
  /** The server of one target (D130): `FMP_*` for production, `FMP_UAT_*` for the test FileMaker; null when its four values are not all set. */
  private cfg(target: FmpTarget = 'PRODUCTION'): FmpConfig | null {
    const prefix = target === 'UAT' ? 'FMP_UAT_' : 'FMP_';
    const base = this.get(`${prefix}HOST`).replace(/\/+$/, '');
    const database = this.get(`${prefix}DATABASE`);
    const user = this.get(`${prefix}USER`);
    const password = this.config.get<string>(`${prefix}PASSWORD`) ?? '';
    if (!base || !database || !user || !password) return null;
    // the UAT copy of UFService has the same layout, field and script unless FMP_UAT_* says otherwise
    const pick = (name: string) => this.get(`${prefix}${name}`) || (target === 'UAT' ? this.get(`FMP_${name}`) : '');
    return {
      target,
      base,
      database,
      user,
      password,
      layout: pick('LAYOUT') || 'ses',
      field: pick('FIELD') || 'ses_body',
      script: pick('SCRIPT') || null,
    };
  }
  /** Is a FileMaker set at all (either target), or this one target. */
  configured(target?: FmpTarget): boolean {
    return target ? this.cfg(target) !== null : this.cfg('PRODUCTION') !== null || this.cfg('UAT') !== null;
  }

  onApplicationBootstrap(): void {
    if (!this.configured()) return;
    const seconds = Number(this.get('FMP_WORKER_INTERVAL_SECONDS') || TICK_DEFAULT_SECONDS);
    if (!(seconds > 0)) {
      this.log.log('FileMaker push configured; worker off (FMP_WORKER_INTERVAL_SECONDS=0): sends only on request');
      return;
    }
    this.timer = setInterval(() => void this.tick().catch((error: unknown) => this.log.error(`FileMaker push round crashed: ${error instanceof Error ? error.message : String(error)}`)), seconds * 1000);
    this.timer.unref();
    this.first = setTimeout(() => void this.tick().catch((error: unknown) => this.log.error(`FileMaker push round crashed: ${error instanceof Error ? error.message : String(error)}`)), 5_000);
    this.first.unref();
    for (const target of ['PRODUCTION', 'UAT'] as const) {
      const cfg = this.cfg(target);
      if (cfg) this.log.log(`FileMaker push on (${target}): layout ${cfg.layout}, field ${cfg.field}, every ${seconds} s`);
    }
  }
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.first) clearTimeout(this.first);
  }

  /** Writes one row of the admin log. Best effort: a log that cannot be written never stops an order or a send. */
  async record(entry: LogEntry, db: Pick<PrismaService, 'fmpLog'> | Prisma.TransactionClient = this.prisma): Promise<void> {
    try {
      await db.fmpLog.create({
        data: {
          id: randomUUID(),
          createdAt: new Date(),
          direction: entry.direction,
          kind: entry.kind,
          ok: entry.ok,
          summary: entry.summary.slice(0, 255),
          batchId: entry.batchId ?? null,
          outboxId: entry.outboxId ?? null,
          reference: entry.reference?.slice(0, 32) ?? null,
          method: entry.method ?? null,
          path: entry.path?.slice(0, 255) ?? null,
          httpStatus: entry.httpStatus ?? null,
          fmCode: entry.fmCode?.slice(0, 16) ?? null,
          durationMs: entry.durationMs ?? null,
          request: entry.request ?? null,
          response: entry.response ?? null,
        },
      });
    } catch (error) {
      this.log.warn(`FileMaker log row not written: ${safe(error)}`);
    }
  }

  /** Clears the log rows older than `LOG_KEEP_DAYS` (the worker asks; it runs at most every 6 hours). */
  private async pruneLogs() {
    if (Date.now() - this.lastPrune < PRUNE_EVERY_MS) return;
    this.lastPrune = Date.now();
    try {
      await this.prisma.fmpLog.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - LOG_KEEP_DAYS * 86_400_000) } } });
    } catch (error) {
      this.log.warn(`FileMaker log clean-up failed: ${safe(error)}`);
    }
  }

  /**
   * Queues one message for FileMaker (inside the caller's transaction). Returns its id, or null when the push is not configured.
   * The payload is the order exactly as SES describes it elsewhere, plus where it comes from, with one difference (D97): the
   * accessories are not bill lines for FileMaker (the shop adds them in FileMaker by hand), so `accessories` is always empty and
   * they are listed, for information only, under `accessoriesForCashier`.
   */
  async enqueue(db: Outbox, session: FmpSession, event: string, releaseFor?: FmpTarget, createdAt?: Date): Promise<string | null> {
    if (!this.configured()) return null;
    const route = await this.route(db, releaseFor);
    if (!route) return null;
    const id = randomUUID();
    const paymentTypes = await loadPaymentTypes(db);
    const queued = new Date();
    const view = orderView(session, paymentTypes);
    const { revision, revisionNote } = fmpRevision(session, event);
    const payload = JSON.stringify({
      source: 'SES',
      // D92: what the FileMaker `ses` script checks before it opens a bill: the contract version, `test` (false: a real order)
      // and `createdAt` as Thai local time with its offset (the script reads the digits as they are written)
      version: FMP_MESSAGE_VERSION,
      // D130: true only for the test FileMaker; the production `ses` script refuses it when its $ALLOW_TEST is 0
      test: route.target === 'UAT',
      createdAt: bangkokIso(queued),
      event,
      outboxId: id,
      queuedAt: queued.toISOString(),
      branch: { code: session.branch.code, name: session.branch.name },
      ...view,
      // D123: an ended order (cancelled, not bought...) says so: the `ses` script opens a bill only for SENT_TO_CASHIER, so a
      // late retry or an ADMIN's resend of a cancelled order can never bill it
      state: session.outcome ? 'CANCELLED' : view.state,
      revision,
      revisionNote,
      // D97: the `ses` script refuses any order with accessories; the shop adds them in FileMaker, so they travel as a note only
      accessories: [],
      accessoriesForCashier: view.accessories,
    });
    if (route.skip) {
      // D130: ADMIN's switch holds it back: kept (status `skipped`, never sent) so the log and the order say why U•POS has no bill
      await db.fmpOutbox.create({
        data: { id, sessionId: session.id, reference: session.reference, event, payload, status: 'skipped', target: 'NONE', lastError: route.skip.slice(0, 255) },
      });
      await this.record(
        { direction: 'SES', kind: 'skipped', ok: true, outboxId: id, reference: session.reference, summary: `ไม่ได้ส่งไป FileMaker (${event}): ${route.skip}`, request: maskedJson(payload) },
        db,
      );
      return id;
    }
    await db.fmpOutbox.create({
      data: { id, sessionId: session.id, reference: session.reference, event, payload, target: route.target, ...(createdAt ? { createdAt } : {}) },
    });
    await this.record(
      {
        direction: 'SES',
        kind: 'queued',
        ok: true,
        outboxId: id,
        reference: session.reference,
        summary: `ใส่คิวส่งไป FileMaker${route.target === 'UAT' ? ' UAT' : ''} (${event})`,
        request: maskedJson(payload),
      },
      db,
    );
    return id;
  }

  /**
   * D130: where one message goes, by ADMIN's switch (`Setting` fmpPushMode). `off` holds a new order back. Null = nothing to queue
   * (production chosen but `FMP_*` not set: the same as before the switch existed).
   *
   * D141: a message that takes a held bill away (sent back to stock, cancelled) is told its FileMaker (`releaseFor`, see
   * `billTargets`) and is never held back: the bill is already there, so dropping the message would leave it behind. While the
   * switch is off it waits in the queue (the worker sends nothing) and goes when ADMIN switches back on; if that FileMaker's
   * settings are gone it fails in the open, where ADMIN sees it and can send it again.
   */
  private async route(db: Outbox, releaseFor?: FmpTarget): Promise<{ target: FmpTarget; skip: string | null } | null> {
    if (releaseFor) return { target: releaseFor, skip: null };
    const mode: FmpPushMode = await this.settings.fmpPushMode(db);
    const target: FmpTarget = mode === 'uat' ? 'UAT' : 'PRODUCTION';
    if (mode === 'off') return { target, skip: 'ADMIN ปิดการส่งเข้า U•POS (FileMaker) อยู่' };
    if (!this.configured(target)) {
      if (target === 'PRODUCTION' && mode === 'production') return null;
      return { target, skip: `ยังไม่ได้ตั้งค่า FileMaker ${target === 'UAT' ? 'UAT (FMP_UAT_*)' : 'จริง (FMP_*)'}` };
    }
    return { target, skip: null };
  }

  /**
   * D141: the FileMakers that must be told when this order leaves the cashier, oldest first (so the order's latest message is the
   * one for the FileMaker it went to last). A FileMaker counts when a message of the order reached it or still can (queued,
   * sending, sent, failed, or tried at least once): the one used last always, an earlier one (the order was sent to the test
   * FileMaker and then to the real one, or the other way round) only while the last thing it got was a bill to open. Messages
   * ADMIN's switch held back reached nobody. Empty = no FileMaker has this order.
   */
  private async billTargets(db: Outbox, sessionId: string): Promise<FmpTarget[]> {
    const rows = await db.fmpOutbox.findMany({
      where: {
        sessionId,
        target: { in: ['PRODUCTION', 'UAT'] },
        OR: [{ status: { in: ['pending', 'sending', 'sent', 'failed'] } }, { attempts: { gt: 0 } }],
      },
      orderBy: { createdAt: 'asc' },
      select: { target: true, event: true },
    });
    const last = new Map<FmpTarget, string>();
    for (const row of rows) {
      const target = row.target as FmpTarget;
      last.delete(target);
      last.set(target, row.event);
    }
    const targets = [...last.keys()];
    return targets.filter((target, index) => index === targets.length - 1 || !RELEASE_EVENTS.includes(last.get(target)!));
  }

  /** D141: the FileMaker this order's bill is in now (where its last message went), or null when no FileMaker has the order. */
  async currentTarget(sessionId: string): Promise<FmpTarget | null> {
    return (await this.billTargets(this.prisma, sessionId)).at(-1) ?? null;
  }

  /**
   * D123: an order FileMaker already got leaves the cashier (sent back to stock, or cancelled): FileMaker is told, so its `ses`
   * script (v3.4) takes the held bill away and frees the serials (and, for a cancel, refuses the order from then on). Nothing is
   * queued for an order SES never sent to FileMaker. Inside the caller's transaction, like `enqueue`. D141: every FileMaker that
   * may hold a bill of the order is told (`billTargets`), not only the one the latest message went to.
   */
  async release(db: Outbox, session: FmpSession, event: FmpReleaseEvent): Promise<string | null> {
    if (!this.configured()) return null;
    return this.enqueueReleases(db, session, event, await this.billTargets(db, session.id));
  }

  /** One release per FileMaker, a millisecond apart so "the order's latest message" is the one for the FileMaker listed last. */
  private async enqueueReleases(db: Outbox, session: FmpSession, event: string, targets: FmpTarget[]): Promise<string | null> {
    const now = Date.now();
    let id: string | null = null;
    for (const [index, target] of targets.entries()) id = await this.enqueue(db, session, event, target, new Date(now + index));
    return id;
  }

  // ---------------------------------------------------------------------------
  // Worker
  // ---------------------------------------------------------------------------
  /** One round: send what is due. Safe to call from several containers (a row is claimed before it is sent). */
  async tick(): Promise<{ sent: number; failed: number }> {
    const result = { sent: 0, failed: 0 };
    if (!this.configured() || this.running) return result;
    // D130: `off` = nothing leaves SES; what was queued before waits and goes when ADMIN switches back on
    if ((await this.settings.fmpPushMode()) === 'off') return result;
    this.running = true;
    const batchId = randomUUID();
    try {
      await this.pruneLogs();
      // a worker that died while sending leaves its rows `sending`: give them back
      await this.prisma.fmpOutbox.updateMany({
        where: { status: 'sending', lockedAt: { lt: new Date(Date.now() - STALE_SENDING_MS) } },
        data: { status: 'pending', lockedAt: null },
      });
      const due = await this.prisma.fmpOutbox.findMany({
        where: { status: 'pending', nextAttemptAt: { lte: new Date() } },
        orderBy: { createdAt: 'asc' },
        take: BATCH,
      });
      if (!due.length) return result;
      // D130: one Data API session per FileMaker (production / UAT) for the whole round
      const tokens = new Map<FmpTarget, { cfg: FmpConfig; token: string }>();
      try {
        for (const row of due) {
          // D141: ADMIN may switch the push off while a round is going: asked before every message, so nothing more leaves SES
          if ((await this.settings.fmpPushMode()) === 'off') break;
          const claimed = await this.prisma.fmpOutbox.updateMany({
            where: { id: row.id, status: 'pending' },
            data: { status: 'sending', lockedAt: new Date(), attempts: { increment: 1 } },
          });
          if (claimed.count !== 1) continue; // another container took it
          try {
            if (await this.superseded(row, batchId)) continue;
            const target: FmpTarget = row.target === 'UAT' ? 'UAT' : 'PRODUCTION';
            const cfg = this.cfg(target);
            if (!cfg) throw new Error(`ยังไม่ได้ตั้งค่า FileMaker ${target === 'UAT' ? 'UAT (FMP_UAT_*)' : 'จริง (FMP_*)'}`);
            let session = tokens.get(target);
            if (!session) {
              session = { cfg, token: await this.login(cfg, batchId) };
              tokens.set(target, session);
            }
            let out;
            try {
              out = await this.deliver(cfg, session.token, row, batchId);
            } catch (error) {
              if (!(error instanceof TokenExpired)) throw error;
              session.token = await this.login(cfg, batchId); // the token was dropped: once more with a new one
              out = await this.deliver(cfg, session.token, row, batchId);
            }
            await this.prisma.fmpOutbox.update({
              where: { id: row.id },
              data: {
                status: 'sent',
                sentAt: new Date(),
                lockedAt: null,
                fmpRecordId: out.recordId,
                scriptResult: out.script,
                lastError: out.scriptError,
                ...(out.snCheck !== undefined ? { snCheck: out.snCheck ? (out.snCheck as unknown as Prisma.InputJsonArray) : Prisma.DbNull } : {}),
                ...(out.verdict ? { ackStatus: out.verdict.status, ackMessage: out.verdict.message, ackAt: new Date(), ackTimeText: null, ackReceivedAt: new Date() } : {}),
              },
            });
            result.sent += 1;
          } catch (error) {
            await this.fail(row, row.attempts + 1, error, batchId);
            result.failed += 1;
          }
        }
      } finally {
        for (const { cfg, token } of tokens.values()) await this.logout(cfg, token, batchId);
      }
    } catch (error) {
      this.log.error(`FileMaker push round failed: ${safe(error)}`);
    } finally {
      this.running = false;
    }
    return result;
  }

  /**
   * D141: a message that opens a bill is not sent once the order has left the cashier after it was queued (a later message takes
   * the bill away: sent back to stock, or cancelled). Sent late (it waited for a retry, or ADMIN's switch was off) it would open a
   * held bill for an order that is not at the cashier any more, and nothing would take that bill away. Kept as `superseded`.
   */
  private async superseded(row: { id: string; sessionId: string; reference: string; event: string; attempts: number; createdAt: Date }, batchId: string): Promise<boolean> {
    if (RELEASE_EVENTS.includes(row.event)) return false;
    const later = await this.prisma.fmpOutbox.findFirst({
      where: { sessionId: row.sessionId, event: { in: [...RELEASE_EVENTS] }, createdAt: { gt: row.createdAt } },
      select: { id: true },
    });
    if (!later) return false;
    const why = 'ออเดอร์ถูกส่งกลับ STOCK / ยกเลิกหลังข้อความนี้เข้าคิว: ไม่ส่งข้อความเปิดบิลเก่า';
    // the claim counted a try that never happened: `attempts` stays "times this message may have reached FileMaker"
    await this.prisma.fmpOutbox.update({ where: { id: row.id }, data: { status: 'superseded', lockedAt: null, attempts: row.attempts, lastError: why } });
    await this.record({ direction: 'SES', kind: 'superseded', ok: true, batchId, outboxId: row.id, reference: row.reference, summary: `ไม่ได้ส่งไป FileMaker (${row.event}): ${why}` });
    return true;
  }

  private async fail(row: { id: string; reference: string }, attempts: number, error: unknown, batchId: string) {
    const message = safe(error);
    const dead = attempts >= FMP_MAX_ATTEMPTS;
    const wait = BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)] * 60_000;
    this.log.error(`FileMaker push ${dead ? 'gave up' : 'will retry'} (attempt ${attempts}): ${message}`);
    await this.record({
      direction: 'SES',
      kind: dead ? 'gave-up' : 'will-retry',
      ok: false,
      batchId,
      outboxId: row.id,
      reference: row.reference,
      summary: `ครั้งที่ ${attempts}/${FMP_MAX_ATTEMPTS} ไม่สำเร็จ: ${message} — ${dead ? 'เลิกส่ง ต้องกด "ส่งซ้ำ" เอง' : `ลองใหม่ใน ${wait / 60_000} นาที`}`,
    });
    await this.prisma.fmpOutbox.update({
      where: { id: row.id },
      data: {
        status: dead ? 'failed' : 'pending',
        lockedAt: null,
        lastError: message.slice(0, 255),
        nextAttemptAt: new Date(Date.now() + wait),
      },
    });
  }

  // ---------------------------------------------------------------------------
  // FileMaker Data API
  // ---------------------------------------------------------------------------
  private async fm(
    cfg: FmpConfig,
    method: 'POST' | 'PATCH' | 'DELETE',
    path: string,
    authorization: string,
    trace: Trace,
    body?: unknown,
    timeoutMs = HTTP_TIMEOUT_MS,
  ): Promise<FmResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const started = Date.now();
    // the path as logged: no host, and the session token that ends a logout path masked
    const logPath = `/fmi/data/vLatest/databases/${encodeURIComponent(cfg.database)}${path}`.replace(/\/sessions\/[^/]+$/, '/sessions/[token]');
    const label = cfg.target === 'UAT' ? '[UAT] ' : ''; // D130
    const entry = { direction: 'OUT' as const, kind: trace.kind, batchId: trace.batchId, outboxId: trace.outboxId, reference: trace.reference, method, path: logPath, request: trace.request };
    try {
      const res = await fetch(`${cfg.base}/fmi/data/vLatest/databases/${encodeURIComponent(cfg.database)}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: authorization },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal,
      });
      const text = await res.text().catch(() => '');
      type FmJson = { response?: Record<string, unknown>; messages?: { code?: string; message?: string }[] };
      let json: FmJson | null;
      try {
        json = JSON.parse(text) as FmJson | null;
      } catch {
        json = null; // not JSON (an HTML error page of a proxy, say): the log keeps the text
      }
      const first = json?.messages?.[0];
      const out = { status: res.status, code: String(first?.code ?? ''), message: String(first?.message ?? ''), response: json?.response ?? {} };
      const recordId = out.response.recordId === undefined ? '' : ` · recordId ${String(out.response.recordId)}`;
      await this.record({
        ...entry,
        ok: out.status === 200 && out.code === '0',
        httpStatus: out.status,
        fmCode: out.code,
        durationMs: Date.now() - started,
        summary: `${label}${trace.what} → HTTP ${out.status}${out.code ? ` · code ${out.code}` : ''}${out.message ? ` ${out.message}` : ''}${recordId}`,
        response: cut(redactToken(text)),
      });
      return out;
    } catch (error) {
      // never echo error.message: a runtime may quote the URL or headers in it
      const message = error instanceof Error && error.name === 'AbortError' ? `FileMaker ไม่ตอบภายใน ${Math.round(timeoutMs / 1000)} วินาที` : 'เชื่อมต่อ FileMaker ไม่สำเร็จ';
      await this.record({ ...entry, ok: false, durationMs: Date.now() - started, summary: `${label}${trace.what} → ${message}` });
      throw new Error(message);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * A Data API session token. The header is the base64 of `user:password` with the trailing `=` taken off, as the FileMaker side
   * specified; if that is refused (401) the standard padded form is tried once.
   */
  private async login(cfg: FmpConfig, batchId: string): Promise<string> {
    const padded = Buffer.from(`${cfg.user}:${cfg.password}`).toString('base64');
    const forms = [...new Set([padded.replace(/=+$/, ''), padded])];
    let last: FmResponse | null = null;
    for (const form of forms) {
      const what = `login (header ${form === padded && forms.length === 1 ? 'Basic' : form === padded ? 'Basic แบบมาตรฐาน มี =' : 'Basic แบบตัด = ออก'})`;
      last = await this.fm(cfg, 'POST', '/sessions', `Basic ${form}`, { kind: 'login', what, batchId }, {});
      const token = last.response.token;
      if (last.status === 200 && typeof token === 'string' && token) return token;
      if (last.status !== 401) break;
    }
    throw new Error(`FileMaker login ไม่สำเร็จ (HTTP ${last?.status} ${last?.code} ${last?.message})`.trim());
  }

  /**
   * D95: FileMaker keeps ONE record per order: its `ses` script finds the record by the reference and needs exactly one. The first
   * message of an order creates it; every later one (sent again after a cashier reject, or an ADMIN's "ส่งซ้ำ") updates that record's
   * body and runs the script again, so the serial numbers scanned last are the ones FileMaker sees. A record FileMaker no longer has
   * is created anew.
   */
  private async deliver(
    cfg: FmpConfig,
    token: string,
    row: { id: string; reference: string; event: string; payload: string; attempts: number; lastError: string | null },
    batchId: string,
  ) {
    // D130: a record id belongs to one FileMaker: never update a production record on the UAT server or the other way round
    const earlier = await this.prisma.fmpOutbox.findFirst({
      where: { reference: row.reference, id: { not: row.id }, fmpRecordId: { not: null }, target: cfg.target },
      orderBy: [{ sentAt: 'desc' }, { createdAt: 'desc' }],
      select: { fmpRecordId: true },
    });
    // D96 / D141: an earlier try may have reached FileMaker without SES learning the record id (a timeout while the script ran):
    // of THIS message (it is a retry, or ADMIN sent a failed one again), or of another message of the order (the bill was opened
    // but the answer was lost, and this is the message that takes the bill away). Then the order is looked up by its reference
    // before creating, so FileMaker never gets a second record of the same order (its script would work on the empty new one).
    const triedBefore = row.attempts > 0 || row.lastError !== null;
    const othersTried = earlier
      ? 0
      : await this.prisma.fmpOutbox.count({ where: { reference: row.reference, id: { not: row.id }, target: cfg.target, attempts: { gt: 0 } } });
    const target = earlier?.fmpRecordId ?? (triedBefore || othersTried > 0 ? await this.findRecord(cfg, token, row, batchId) : null);
    // only this message's own earlier try can have made the record: FileMaker answering "already done" is then this message's success
    const ownRetry = !earlier && triedBefore && othersTried === 0;
    if (target) {
      const out = await this.writeRecord(cfg, token, row, batchId, target, ownRetry);
      if (out !== 'missing') return out;
      await this.record({ direction: 'SES', kind: 'record-gone', ok: false, batchId, outboxId: row.id, reference: row.reference, summary: `FileMaker ไม่มี record ${target} แล้ว: สร้างใหม่` });
    }
    const created = await this.writeRecord(cfg, token, row, batchId, null);
    if (created === 'missing') throw new Error('FileMaker ปฏิเสธการสร้าง record');
    return created;
  }

  /** The record id of the order's record in the `ses` layout (found by `ses_id` = reference), or null when there is none. */
  private async findRecord(cfg: FmpConfig, token: string, row: { id: string; reference: string }, batchId: string): Promise<string | null> {
    const res = await this.fm(
      cfg,
      'POST',
      `/layouts/${encodeURIComponent(cfg.layout)}/_find`,
      `Bearer ${token}`,
      { kind: 'find', what: `ค้น record ของ ${row.reference} (ครั้งก่อนอาจไปถึง FileMaker แล้ว)`, batchId, outboxId: row.id, reference: row.reference },
      { query: [{ ses_id: `==${row.reference}` }], limit: 5 },
    );
    if (res.status === 401 && res.code === '952') throw new TokenExpired();
    if (res.code === '401') return null; // "No records match the request"
    if (res.status !== 200 || res.code !== '0') throw new Error(`ค้น record ใน FileMaker ไม่สำเร็จ (HTTP ${res.status} ${res.code} ${res.message})`.trim());
    const data = Array.isArray(res.response.data) ? (res.response.data as { recordId?: unknown }[]) : [];
    const ids = data.map((d) => String(d.recordId ?? '')).filter(Boolean);
    return ids.length ? ids.sort((a, b) => Number(b) - Number(a))[0].slice(0, 32) : null; // the newest if FileMaker has several
  }

  /** Creates (`recordId` null) or updates one record of the `ses` layout and reads what the script answered. */
  private async writeRecord(
    cfg: FmpConfig,
    token: string,
    row: { id: string; reference: string; event: string; payload: string },
    batchId: string,
    recordId: string | null,
    ownRetry = false,
  ) {
    const body: Record<string, unknown> = { fieldData: { [cfg.field]: row.payload } };
    if (cfg.script) {
      body.script = cfg.script;
      body['script.param'] = row.reference; // D91: the FileMaker script takes the order's reference (its "ses id") and nothing else
    }
    const what = recordId
      ? `แก้ record ${recordId} ใน layout ${cfg.layout} (ส่งซ้ำ ${row.event})${cfg.script ? ` + script ${cfg.script}` : ''}`
      : `สร้าง record ใน layout ${cfg.layout} ฟิลด์ ${cfg.field} (${row.event})${cfg.script ? ` + script ${cfg.script}` : ''}`;
    const trace: Trace = { kind: recordId ? 'update' : 'create', what, batchId, outboxId: row.id, reference: row.reference, request: maskedJson(row.payload) };
    const path = `/layouts/${encodeURIComponent(cfg.layout)}/records${recordId ? `/${encodeURIComponent(recordId)}` : ''}`;
    const res = await this.fm(cfg, recordId ? 'PATCH' : 'POST', path, `Bearer ${token}`, trace, body, cfg.script ? SCRIPT_TIMEOUT_MS : HTTP_TIMEOUT_MS);
    if (res.status === 401 || res.code === '952') throw new TokenExpired();
    if (recordId && res.code === '101') return 'missing' as const; // "Record is missing": deleted in FileMaker
    if (res.status !== 200 || res.code !== '0')
      throw new Error(`FileMaker ปฏิเสธ (HTTP ${res.status} ${res.code} ${res.message})`.trim());
    const scriptError = res.response.scriptError === undefined ? '0' : String(res.response.scriptError);
    const scriptResult = cfg.script ? String(res.response.scriptResult ?? '') : null;
    const verdict = scriptResult ? scriptVerdict(scriptResult, recordId !== null && !ownRetry) : null;
    if (verdict && scriptResult)
      await this.record({
        direction: 'IN',
        kind: 'script',
        ok: verdict.status === 'success',
        batchId,
        outboxId: row.id,
        reference: row.reference,
        summary: `สคริปต์ ${cfg.script} ตอบ: ${verdict.message}`.slice(0, 255),
        response: scriptResult.slice(0, 8000),
      });
    if (scriptIsBusy(scriptResult)) throw new Error('FileMaker ยังเปิดบิลจากข้อความก่อนหน้าไม่เสร็จ (IN_PROGRESS)');
    return {
      recordId: recordId ?? (res.response.recordId === undefined ? null : String(res.response.recordId).slice(0, 32)),
      script: scriptResult === null ? null : scriptResult.slice(0, 200),
      // the record exists: a script error must not make SES send it again, it is only recorded
      scriptError: scriptError === '0' ? null : `script error ${scriptError}`,
      verdict,
      // D119: undefined = no script ran (leave the column alone); null = the script sent no snCheck
      snCheck: scriptResult === null ? undefined : parseSnCheck(scriptResult),
    };
  }

  private async logout(cfg: FmpConfig, token: string, batchId: string) {
    try {
      await this.fm(cfg, 'DELETE', `/sessions/${encodeURIComponent(token)}`, 'Bearer unused', { kind: 'logout', what: 'logout (คืน token)', batchId });
    } catch {
      // the token ends by itself after ~15 minutes
    }
  }

  // ---------------------------------------------------------------------------
  // Admin
  // ---------------------------------------------------------------------------
  async status() {
    const cfg = this.cfg();
    const uat = this.cfg('UAT');
    const [counts, rows, mode] = await Promise.all([
      this.prisma.fmpOutbox.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.fmpOutbox.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          reference: true,
          event: true,
          status: true,
          attempts: true,
          nextAttemptAt: true,
          createdAt: true,
          sentAt: true,
          fmpRecordId: true,
          scriptResult: true,
          lastError: true,
          ackStatus: true,
          ackMessage: true,
          ackAt: true,
          ackTimeText: true,
          ackReceivedAt: true,
          snCheck: true,
          target: true,
        },
      }),
      this.settings.fmpPushModeRow(),
    ]);
    const count = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
    return {
      configured: cfg !== null,
      host: cfg ? new URL(cfg.base).host : null,
      database: cfg?.database ?? null,
      layout: cfg?.layout ?? null,
      field: cfg?.field ?? null,
      script: cfg?.script ?? null,
      callback: { path: FMP_CALLBACK_PATH, keySet: this.callbackKey() !== null },
      // D130: ADMIN's switch, and the test FileMaker it can point at
      mode,
      uat: { configured: uat !== null, host: uat ? new URL(uat.base).host : null, database: uat?.database ?? null },
      counts: { pending: count('pending'), sending: count('sending'), sent: count('sent'), failed: count('failed'), skipped: count('skipped'), superseded: count('superseded') },
      rows,
    };
  }

  /**
   * D130: ADMIN switches where orders go. `uat` needs `FMP_UAT_*`, `production` needs `FMP_*` (400 otherwise); `off` is always
   * allowed. Applies to the next message: one already queued keeps its target (and waits while `off`).
   */
  async setMode(mode: FmpPushMode, staffId: string) {
    if (mode === 'uat' && !this.configured('UAT')) throw new BadRequestException('ยังไม่ได้ตั้งค่า FileMaker UAT (FMP_UAT_HOST, FMP_UAT_DATABASE, FMP_UAT_USER, FMP_UAT_PASSWORD)');
    if (mode === 'production' && !this.configured('PRODUCTION')) throw new BadRequestException('ยังไม่ได้ตั้งค่า FileMaker จริง (FMP_HOST, FMP_DATABASE, FMP_USER, FMP_PASSWORD)');
    const before = await this.settings.fmpPushMode();
    const row = await this.settings.setFmpPushMode(mode, staffId);
    const names: Record<FmpPushMode, string> = { production: 'ส่งจริง', off: 'ปิด', uat: 'UAT' };
    await this.record({ direction: 'SES', kind: 'mode', ok: true, summary: `ADMIN ${staffId} เปลี่ยนการส่งเข้า U•POS: ${names[before]} → ${names[mode]}` });
    return row;
  }

  /**
   * SES-10 (D116): what needs a person. `waiting` = orders SES sent on that U•POS / FileMaker has not opened a bill for in `openMinutes`
   * (default 30), or opened but not paid in `payMinutes` (default 240). `problems` = orders whose LATEST message to FileMaker failed,
   * is still waiting to go after `stuckMinutes` (default 10), or got an error answer from the `ses` script (the bill was not opened).
   * Only orders of the last 14 days, newest problems first; a later good message for the same order clears the problem.
   */
  async attention(options: { openMinutes?: number; payMinutes?: number; stuckMinutes?: number } = {}) {
    const clamp = (value: number | undefined, fallback: number, min: number, max: number) =>
      Math.min(max, Math.max(min, Number.isFinite(value) ? (value as number) : fallback));
    const openMinutes = clamp(options.openMinutes, 30, 5, 24 * 60);
    const payMinutes = clamp(options.payMinutes, 240, 30, 7 * 24 * 60);
    const stuckMinutes = clamp(options.stuckMinutes, FMP_STUCK_MINUTES, 2, 24 * 60);
    const now = Date.now();
    const since = new Date(now - 14 * 24 * 3600_000);

    const sessions = await this.prisma.customerSession.findMany({
      where: { state: { in: ['SENT_TO_CASHIER', 'CASHIER_RECEIVED', 'CASHIER_SCAN', 'BILL_OPENED'] }, customerWalkInAt: { gte: since } },
      select: {
        id: true,
        reference: true,
        state: true,
        queueNo: true,
        posBillNo: true,
        posBillOpenedAt: true,
        billOpenedAt: true,
        stockFoundAt: true,
        branch: { select: { code: true, name: true } },
        events: { where: { eventType: 'STOCK_SENT_TO_CASHIER' }, orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
      },
      take: 500,
    });
    const outboxRows = await this.prisma.fmpOutbox.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 1000,
      select: { id: true, sessionId: true, reference: true, event: true, status: true, attempts: true, lastError: true, ackStatus: true, ackMessage: true, scriptResult: true, snCheck: true, createdAt: true, sentAt: true },
    });
    const latest = new Map<string, (typeof outboxRows)[number]>();
    for (const row of outboxRows) if (!latest.has(row.reference)) latest.set(row.reference, row);

    const waiting = sessions
      .map((x) => {
        const billOpen = x.state === 'BILL_OPENED';
        const out = latest.get(x.reference);
        // D119: FileMaker opens a held bill when its `ses` script answers CREATED, and only sends a bill number at payment;
        // so an order whose latest message got a success answer is "held bill open, waiting for payment" from that moment
        const held = !billOpen && out?.ackStatus === 'success' && out.sentAt !== null;
        const waitingSince = billOpen
          ? (x.posBillOpenedAt ?? x.billOpenedAt)
          : held
            ? out.sentAt
            : (x.events[0]?.createdAt ?? x.stockFoundAt);
        const minutes = waitingSince ? Math.floor((now - waitingSince.getTime()) / 60_000) : null;
        const late = minutes !== null && minutes >= (billOpen || held ? payMinutes : openMinutes);
        return {
          late,
          item: {
            sessionId: x.id,
            reference: x.reference,
            branch: x.branch.name,
            branchCode: x.branch.code,
            queueNo: x.queueNo,
            stage: billOpen ? 'bill-open' : held ? 'held-bill' : 'no-bill',
            since: waitingSince?.toISOString() ?? null,
            minutes,
            posBillNo: x.posBillNo,
            fmp: out ? { status: out.status, error: out.status === 'sent' ? null : out.lastError, ackStatus: out.ackStatus, ackMessage: out.ackMessage } : null,
          },
        };
      })
      .filter((x) => x.late)
      .map((x) => x.item)
      .sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0))
      .slice(0, 100);

    const problems = [...latest.values()]
      .map((row) => {
        const age = Math.floor((now - row.createdAt.getTime()) / 60_000);
        // D119: the bill opened but some serials were not put on it (wrong branch, not in stock, ...): the cashier scans them
        const skipped = ((row.snCheck as SnCheck[] | null) ?? []).filter((c) => !c.written);
        const kind = fmpAttentionKind(row, now, stuckMinutes);
        return kind
          ? {
              outboxId: row.id,
              reference: row.reference,
              event: row.event,
              kind,
              attempts: row.attempts,
              message:
                kind === 'sn-skipped'
                  ? `เปิดบิลแล้ว แต่ ${skipped.length} SN ไม่ได้ลงบิล: ${skipped.map((c) => `${c.sn} (${c.code}${c.branch ? ` สาขา ${c.branch}` : ''}${c.model ? ` รุ่น ${c.model}` : ''})`).join(', ')}`.slice(0, 500)
                  : row.ackStatus === 'error'
                    ? (row.ackMessage ?? row.scriptResult)
                    : row.lastError,
              snCheck: (row.snCheck as SnCheck[] | null) ?? null,
              at: row.createdAt.toISOString(),
              minutes: age,
            }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.minutes - b.minutes)
      .slice(0, 100);

    return { thresholds: { openMinutes, payMinutes, stuckMinutes }, waiting, problems, total: waiting.length + problems.length };
  }

  /** A failed (or waiting) message goes again at once. `by` is the ADMIN who asked, for the log. */
  async retry(id: string, by = 'ADMIN') {
    const row = await this.prisma.fmpOutbox.findUnique({ where: { id } });
    if (!row || !['failed', 'pending'].includes(row.status)) return null;
    await this.record({ direction: 'SES', kind: 'retry', ok: true, outboxId: row.id, reference: row.reference, summary: `${by} สั่งส่งซ้ำ (เดิม: ${row.status}, ลองมาแล้ว ${row.attempts} ครั้ง)` });
    await this.prisma.fmpOutbox.update({
      where: { id },
      data: { status: 'pending', attempts: 0, nextAttemptAt: new Date(), lockedAt: null },
    });
    return { ok: true };
  }

  /**
   * Sends an existing order again, e.g. for the FileMaker team to test with a real order, or from "ออเดอร์ที่ต้องดู". D123: the
   * message fits where the order is now: `CANCELLED` for an ended order, `RETURNED_TO_STOCK` for one back with stock (both take
   * the held bill away), `RESEND` otherwise.
   */
  async resend(reference: string, by = 'ADMIN') {
    if (!this.configured()) return { error: 'not-configured' as const };
    const session = await this.prisma.customerSession.findUnique({
      where: { reference },
      include: {
        branch: true,
        items: { include: { sku: true, serials: true }, orderBy: { createdAt: 'asc' } },
        accessories: true,
        ontop: true,
        points: true,
        burnPoints: true,
        payments: true,
        events: { orderBy: { createdAt: 'asc' }, select: { eventType: true, metadata: true } },
      },
    });
    if (!session) return { error: 'not-found' as const };
    const event = session.outcome ? 'CANCELLED' : AT_STOCK.includes(session.state) ? 'RETURNED_TO_STOCK' : 'RESEND';
    if (event === 'RESEND') {
      await this.record({ direction: 'SES', kind: 'resend', ok: true, reference, summary: `${by} สั่งส่งออเดอร์นี้ซ้ำ (${event})` });
      return { id: await this.enqueue(this.prisma, session, event) };
    }
    // D141: "take the held bill away" only makes sense for a FileMaker that has the order. Told before the order was ever sent,
    // FileMaker would note the round as returned and then refuse the first real send of the same round as stale.
    const targets = await this.billTargets(this.prisma, session.id);
    if (!targets.length) return { error: 'never-sent' as const };
    await this.record({ direction: 'SES', kind: 'resend', ok: true, reference, summary: `${by} สั่งส่งออเดอร์นี้ซ้ำ (${event})` });
    return { id: await this.enqueueReleases(this.prisma, session, event, targets) };
  }

  // ---------------------------------------------------------------------------
  // FileMaker -> SES (D90)
  // ---------------------------------------------------------------------------
  /** The key FileMaker sends as `Authorization: Bearer <key>` to the callback door; null (door off) when unset or under 32 characters. */
  callbackKey(): string | null {
    const key = (this.config.get<string>('FMP_CALLBACK_KEY') ?? '').trim();
    return key.length >= 32 ? key : null;
  }
  /** D141: the test FileMaker's own key for the callback door (`FMP_UAT_CALLBACK_KEY`); '' when unset: then both share `FMP_CALLBACK_KEY`. */
  callbackUatKey(): string {
    return (this.config.get<string>('FMP_UAT_CALLBACK_KEY') ?? '').trim();
  }

  /**
   * FileMaker reports what it did with a message ("done", "failed"). The message is found by `outboxId` (what SES sent in the
   * record) or, failing that, `reference` (its latest message). Tolerant on purpose: only the id is required; the status, a
   * message and a time are read when present, and the whole body (phones masked) is kept in the log, so what FileMaker really
   * sends is visible. Never changes the order; it only records. Every call is logged, whatever the outcome.
   *
   * D141: `source` is the FileMaker that is calling when SES can tell (it used its own key, see `keySource`). A report then only
   * lands on a message that went to that FileMaker: by `reference` the latest such message is taken, and an `outboxId` of the other
   * FileMaker is refused (409), so the test FileMaker never writes on an order that is in the real one. And a report that names
   * only the order (`reference`), not the message, never replaces the error the `ses` script answered for that message with a
   * non-error: an old "done" arriving late must not hide "the held bill could not be taken away".
   */
  async receiveCallback(body: Record<string, unknown>, source: FmpTarget | null = null) {
    const started = Date.now();
    const outboxId = pickText(body, ['outboxId'], 36);
    const reference = pickText(body, ['reference'], 32);
    const request = maskedJson(body);
    const finish = (httpStatus: number, summary: string, answer: object, ids: { outboxId?: string | null; reference?: string | null }) =>
      this.record({
        direction: 'IN',
        kind: 'callback',
        ok: httpStatus === 200,
        method: 'POST',
        path: FMP_CALLBACK_PATH,
        httpStatus,
        durationMs: Date.now() - started,
        summary,
        request,
        response: JSON.stringify(answer),
        outboxId: ids.outboxId ?? null,
        reference: ids.reference ?? null,
      });
    const refuse = async (httpStatus: 400 | 404 | 409, message: string) => {
      await finish(httpStatus, message, { error: message }, { outboxId, reference });
      throw httpStatus === 400 ? new BadRequestException(message) : httpStatus === 409 ? new ConflictException(message) : new NotFoundException(message);
    };

    if (!outboxId && !reference) return refuse(400, 'ต้องส่ง outboxId หรือ reference');
    const row = outboxId
      ? await this.prisma.fmpOutbox.findUnique({ where: { id: outboxId } })
      : await this.prisma.fmpOutbox.findFirst({ where: { reference: reference!, ...(source ? { target: source } : {}) }, orderBy: { createdAt: 'desc' } });
    if (!row) return refuse(404, outboxId ? 'ไม่พบ outboxId นี้' : source ? `ไม่พบ reference นี้ในข้อความที่ส่งไป FileMaker ${source === 'UAT' ? 'UAT' : 'จริง'}` : 'ไม่พบ reference นี้');
    if (reference && row.reference !== reference) return refuse(400, 'outboxId กับ reference ไม่ตรงกัน');
    if (source && (row.target === 'PRODUCTION' || row.target === 'UAT') && row.target !== source)
      return refuse(409, `ข้อความนี้ส่งไป FileMaker ${row.target === 'UAT' ? 'UAT' : 'จริง'} แต่รายงานมาจาก FileMaker ${source === 'UAT' ? 'UAT' : 'จริง'}`);

    const ackStatus = ackStatusOf(body);
    const message = pickText(body, ['message', 'msg', 'detail', 'note']);
    const timeText = pickText(body, ['time', 'occurredAt', 'at', 'timestamp', 'datetime', 'completedAt', 'doneAt'], 40);
    const ackAt = timeText ? parseFmpTime(timeText) : null;
    // D141: named by the order only, it may be about an earlier message: it is logged, but does not replace the error the `ses`
    // script itself answered for the latest one (reports on the callback door still replace each other: the latest wins, D90)
    const logOnly = !outboxId && ackStatus !== 'error' && row.ackStatus === 'error' && scriptRefused(row.scriptResult);
    if (!logOnly)
      await this.prisma.fmpOutbox.update({
        where: { id: row.id },
        data: { ackStatus, ackMessage: message, ackAt, ackTimeText: timeText, ackReceivedAt: new Date() },
      });
    const answer = { ok: true, outboxId: row.id, reference: row.reference, status: ackStatus, time: ackAt?.toISOString() ?? null, timeReceived: timeText !== null };
    const timeNote = !timeText ? ' · ไม่ได้ส่งเวลา' : ackAt ? '' : ` · อ่านเวลา "${timeText}" ไม่ได้`;
    const kept = logOnly ? ' · เก็บใน log เท่านั้น (ข้อความล่าสุดของออเดอร์มี error อยู่ และรายงานนี้ไม่ได้ระบุ outboxId)' : '';
    await finish(200, `FileMaker รายงาน ${ackStatus}${message ? `: ${message}` : ''}${timeNote}${kept}`, answer, { outboxId: row.id, reference: row.reference });
    return answer;
  }

  // ---------------------------------------------------------------------------
  // Admin log (D90)
  // ---------------------------------------------------------------------------
  /** The log, newest first, without the bodies (the list stays light); `after` is the id of the last row of the previous page. */
  async logs(query: { reference?: string; direction?: string; problems?: boolean; take?: number; after?: string }) {
    const take = Math.min(Math.max(query.take ?? 100, 1), 200);
    const rows = await this.prisma.fmpLog.findMany({
      where: {
        ...(query.reference ? { reference: { contains: query.reference } } : {}),
        ...(query.direction ? { direction: query.direction } : {}),
        ...(query.problems ? { ok: false } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(query.after ? { cursor: { id: query.after }, skip: 1 } : {}),
      omit: { request: true, response: true },
    });
    return { rows: rows.slice(0, take), next: rows.length > take ? rows[take - 1].id : null };
  }

  /** One log row with what was sent and what came back. */
  logDetail(id: string) {
    return this.prisma.fmpLog.findUnique({ where: { id } });
  }
}

class TokenExpired extends Error {}

/** A message safe to log and to show an ADMIN: no URL, no headers, no credentials. */
function safe(error: unknown): string {
  const text = error instanceof Error ? error.message : 'unknown error';
  return text.replace(/https?:\/\/\S+/gi, '[url]').slice(0, 255);
}
