import { isMainDeviceLine, type BillLine, type CoverageSession } from './coverage';

/**
 * D215: how long a sale takes in SES and who uses it, beside the D214 coverage. Pure functions of the same rows (plus the
 * session's times and staff, and the bill's salesperson), so they test without either database.
 */

export interface UsageSession extends CoverageSession {
  /** the ERP staff id when the account came from the ERP, else the SES staff id: the key bills are matched on */
  staff: string;
  staffName: string;
  walkInAt: Date;
  selectedAt: Date | null;
  foundAt: Date | null;
  /** when U•POS opened the bill (F17), else when SES recorded it */
  billAt: Date | null;
  /** D217: when the customer signed FileMaker's goods-receipt form for the bill (null: not signed, or the bill has no form) */
  signedAt?: Date | null;
}

export interface UsageLine extends BillLine {
  /** the salesperson on the bill (ERP staff id) and the name warroom holds */
  staff: string | null;
  staffName: string | null;
}

export interface Timing {
  /** bought sessions with a bill time: what the figures below are taken over */
  timed: number;
  avgMin: number | null;
  medianMin: number | null;
  p90Min: number | null;
  /**
   * average minutes per step: open -> products confirmed, -> stock found, -> bill opened, and (D217, over `signed` only) bill
   * opened -> the customer signed the goods-receipt form
   */
  steps: { select: number | null; stock: number | null; cashier: number | null; handover: number | null };
  /** how many took < 2, 2-10, 10-30 and > 30 minutes from opening the session to the bill */
  buckets: { under2: number; to10: number; to30: number; over30: number };
  /** D217: timed sessions whose customer signed the goods-receipt form within `LATE_SIGN_MIN` of the bill */
  signed: number;
  /** signed later than that (the device picked up another time): counted here, left out of the times */
  signedLate: number;
  /** minutes from opening the session to the signature: the whole sale, over `signed` */
  endToEnd: { avgMin: number | null; medianMin: number | null; p90Min: number | null };
}

/** D217: a signature this long after the bill is a later pick-up, not the service at the counter. */
export const LATE_SIGN_MIN = 180;

export interface StaffUsage {
  staff: string;
  name: string;
  branch: string | null;
  sessions: number;
  bought: number;
  cancelled: number;
  open: number;
  /** distinct bills of the branch this person's sessions point at */
  matched: number;
  /** complete bills on which this person is the salesperson, at the counted branches and days */
  bills: number;
  deviceBills: number;
  medianMin: number | null;
}

export interface UsageReport {
  timing: Timing;
  branchTiming: Record<string, Timing>;
  staff: StaffUsage[];
}

const minutes = (a: Date | null, b: Date | null) => (a && b ? (b.getTime() - a.getTime()) / 60_000 : null);
const round1 = (n: number) => Math.round(n * 10) / 10;
function avg(values: number[]): number | null {
  return values.length ? round1(values.reduce((s, v) => s + v, 0) / values.length) : null;
}
/** The q-quantile (nearest rank) of the values. */
export function quantile(values: number[], q: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return round1(sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))]);
}

/** Timing over the bought sessions given (a negative step, a clock oddity, is left out of that step). */
export function timingOf(sessions: UsageSession[]): Timing {
  const totals: number[] = [];
  const select: number[] = [];
  const stock: number[] = [];
  const cashier: number[] = [];
  const handover: number[] = [];
  const whole: number[] = [];
  let late = 0;
  const buckets = { under2: 0, to10: 0, to30: 0, over30: 0 };
  for (const s of sessions) {
    if (s.state !== 'COMPLETED') continue;
    const total = minutes(s.walkInAt, s.billAt);
    if (total === null || total < 0) continue;
    totals.push(total);
    if (total < 2) buckets.under2 += 1;
    else if (total < 10) buckets.to10 += 1;
    else if (total <= 30) buckets.to30 += 1;
    else buckets.over30 += 1;
    const a = minutes(s.walkInAt, s.selectedAt);
    const b = minutes(s.selectedAt, s.foundAt);
    const c = minutes(s.foundAt, s.billAt);
    if (a !== null && a >= 0) select.push(a);
    if (b !== null && b >= 0) stock.push(b);
    if (c !== null && c >= 0) cashier.push(c);
    // the service allows a signature up to 5 minutes before the bill (clocks apart): that counts as 0
    const d = minutes(s.billAt, s.signedAt ?? null);
    if (d === null) continue;
    if (d > LATE_SIGN_MIN) late += 1;
    else {
      handover.push(Math.max(0, d));
      whole.push(total + Math.max(0, d));
    }
  }
  return {
    timed: totals.length,
    avgMin: avg(totals),
    medianMin: quantile(totals, 0.5),
    p90Min: quantile(totals, 0.9),
    steps: { select: avg(select), stock: avg(stock), cashier: avg(cashier), handover: avg(handover) },
    buckets,
    signed: whole.length,
    signedLate: late,
    endToEnd: { avgMin: avg(whole), medianMin: quantile(whole, 0.5), p90Min: quantile(whole, 0.9) },
  };
}

/**
 * Timing and per-person use. `countedFrom` per branch comes from the coverage report (each branch from its first SES day);
 * the same rule applies here so the two parts of the page always agree.
 */
export function buildUsage(input: {
  to: string;
  countedFrom: Record<string, string | null>;
  sessions: UsageSession[];
  lines: UsageLine[];
}): UsageReport {
  const counted = (branch: string | null, day: string) => {
    const from = branch ? input.countedFrom[branch] : undefined;
    return Boolean(from) && day >= (from as string) && day <= input.to;
  };
  const sessions = input.sessions.filter((s) => counted(s.branch, s.date));

  const bills = new Map<string, { branch: string | null; date: string; device: boolean; staff: string | null; staffName: string | null }>();
  for (const line of input.lines) {
    const known = bills.get(line.bill);
    const device = isMainDeviceLine(line);
    const staff = line.staff?.trim() || null;
    const staffName = line.staffName?.trim() || null;
    if (known) {
      known.device ||= device;
      known.staff ??= staff;
      known.staffName ??= staffName;
    } else bills.set(line.bill, { branch: line.branch, date: line.date, device, staff, staffName });
  }

  const people = new Map<string, StaffUsage & { branches: Map<string, number>; times: UsageSession[]; matchedBills: Set<string> }>();
  const person = (staff: string, name: string | null) => {
    let p = people.get(staff);
    if (!p) {
      p = {
        staff, name: name || staff, branch: null, sessions: 0, bought: 0, cancelled: 0, open: 0, matched: 0, bills: 0,
        deviceBills: 0, medianMin: null, branches: new Map(), times: [], matchedBills: new Set(),
      };
      people.set(staff, p);
    }
    return p;
  };
  for (const s of sessions) {
    const p = person(s.staff, s.staffName);
    p.name = s.staffName || p.name; // the SES name wins over warroom's spelling
    p.branches.set(s.branch, (p.branches.get(s.branch) ?? 0) + 1);
    p.sessions += 1;
    if (s.state === 'COMPLETED') {
      p.bought += 1;
      p.times.push(s);
    } else if (s.outcome === 'CUSTOMER_CANCELLED') p.cancelled += 1;
    else p.open += 1;
    const bill = s.posBillNo ? bills.get(s.posBillNo) : undefined;
    if (s.posBillNo && bill && bill.branch === s.branch && counted(bill.branch, bill.date)) p.matchedBills.add(s.posBillNo);
  }
  for (const [, bill] of bills) {
    if (!bill.staff || !counted(bill.branch, bill.date)) continue;
    const p = person(bill.staff, bill.staffName);
    if (bill.branch) p.branches.set(bill.branch, (p.branches.get(bill.branch) ?? 0) + 1);
    p.bills += 1;
    if (bill.device) p.deviceBills += 1;
  }

  const byBranch = new Map<string, UsageSession[]>();
  for (const s of sessions) byBranch.set(s.branch, [...(byBranch.get(s.branch) ?? []), s]);

  const staff: StaffUsage[] = [...people.values()]
    .map(({ branches, times, matchedBills, ...p }) => ({
      ...p,
      branch: [...branches].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
      matched: matchedBills.size,
      medianMin: timingOf(times).medianMin,
    }))
    .sort((a, b) => b.bills - a.bills || b.sessions - a.sessions || a.staff.localeCompare(b.staff));

  return {
    timing: timingOf(sessions),
    branchTiming: Object.fromEntries([...byBranch].map(([code, list]) => [code, timingOf(list)])),
    staff,
  };
}
