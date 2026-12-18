import { deviceLineOf, mapCategory } from '../warroom/warroom-sync.service';

/**
 * D214: how much of a branch's real selling goes through SES. "Real" is the bill the cashier closed in the ERP (warroom's
 * `mart.bill_clean`: lines of complete bills, a cancelled bill header drops every line); SES's side is the Customer Session
 * and the bill number U•POS reported for it (`posBillNo`, F17). Everything here is a pure function of those rows, so the
 * numbers can be tested without either database.
 */

/** One line of a complete bill, as warroom holds it. `date` is the Bangkok day (FileMaker wall time). */
export interface BillLine {
  bill: string;
  date: string;
  /** when the bill was opened (FileMaker wall time, "2026-12-17 15:04:11"); only used for `latestBillAt` */
  at?: string | null;
  branch: string | null;
  category: string | null;
  subcat: string | null;
  model: string | null;
  name: string | null;
}

/** One SES session; `date` is the Bangkok day the customer walked in. */
export interface CoverageSession {
  branch: string;
  date: string;
  state: string;
  outcome: string | null;
  posBillNo: string | null;
}

export interface CoverageBranch {
  code: string;
  name: string;
  /** the first Bangkok day with a session at this branch, ever: the days before it are not counted (the shop had no SES yet) */
  startedOn: string | null;
}

export interface CoverageCounts {
  /** complete bills of the branch on the counted days */
  bills: number;
  /** of those, bills with at least one main device line (iPhone, iPad, Mac, Watch, AirPods, Apple TV, HomePod, AirTag) */
  deviceBills: number;
  sessions: number;
  /** sessions that reached the end (state COMPLETED) */
  bought: number;
  cancelled: number;
  /** still under way (or left behind): neither bought nor cancelled */
  open: number;
  /** sessions with a U•POS bill number */
  withBill: number;
  /** distinct bills of THIS branch that a session points at: the part of `bills` that went through SES */
  matched: number;
  /** the same for device bills: the part of `deviceBills` that went through SES */
  matchedDevice: number;
  /** sessions whose bill is a complete bill of another branch (head office, online): real, but not in `bills` */
  matchedElsewhere: number;
  /** sessions whose bill number is not a complete bill in warroom: cancelled since, or not loaded yet */
  billNotFound: number;
}

export interface CoverageDay extends CoverageCounts {
  date: string;
}

export interface CoverageReport {
  from: string;
  to: string;
  branches: (CoverageBranch & CoverageCounts & { countedFrom: string | null })[];
  days: CoverageDay[];
  total: CoverageCounts;
  /** the latest bill time warroom holds among the rows read (FileMaker wall time), to say how fresh the bill side is */
  latestBillAt: string | null;
}

const MAIN_DEVICES = new Set(['iPhone', 'iPad', 'Watch', 'Mac']);
/** Spare parts, service and batteries are filed under a device word ("iPhone Spare Part") but are not a device sale. */
const NOT_A_DEVICE = /spare|part\b|service|battery/i;

/** Whether a bill line sells a main device: the products SES's catalog sells as main products (D72, D112). */
export function isMainDeviceLine(line: Pick<BillLine, 'category' | 'subcat' | 'model' | 'name'>): boolean {
  if (NOT_A_DEVICE.test(line.category ?? '')) return false;
  if (/^battery\b/i.test(line.name ?? '')) return false;
  const rule = mapCategory(line.category);
  if (rule && !rule.isAccessory && MAIN_DEVICES.has(rule.name)) return true;
  return deviceLineOf(line.subcat, line.model, line.name) !== null;
}

const zero = (): CoverageCounts => ({
  bills: 0,
  deviceBills: 0,
  sessions: 0,
  bought: 0,
  cancelled: 0,
  open: 0,
  withBill: 0,
  matched: 0,
  matchedDevice: 0,
  matchedElsewhere: 0,
  billNotFound: 0,
});

function add(into: CoverageCounts, from: CoverageCounts) {
  for (const key of Object.keys(into) as (keyof CoverageCounts)[]) into[key] += from[key];
}

/** Every Bangkok day from `from` to `to`, both included (YYYY-MM-DD). */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const end = Date.parse(`${to}T00:00:00Z`);
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= end; t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/**
 * The report. `lines` must hold every line of the branches' bills in the range AND the lines of every bill a session points
 * at (wherever it was sold), so a session's bill is found even when another branch issued it.
 */
export function buildCoverage(input: {
  from: string;
  to: string;
  branches: CoverageBranch[];
  sessions: CoverageSession[];
  lines: BillLine[];
}): CoverageReport {
  const { from, to } = input;
  const bills = new Map<string, { branch: string | null; date: string; device: boolean }>();
  let latestBillAt: string | null = null;
  for (const line of input.lines) {
    const known = bills.get(line.bill);
    const device = isMainDeviceLine(line);
    if (known) known.device ||= device;
    else bills.set(line.bill, { branch: line.branch, date: line.date, device });
  }
  for (const line of input.lines) {
    const at = line.at ?? line.date;
    if (!latestBillAt || at > latestBillAt) latestBillAt = at;
  }

  const days = daysBetween(from, to);
  const byDay = new Map(days.map((d) => [d, zero()]));
  const total = zero();
  const branches = input.branches.map((branch) => {
    const countedFrom = branch.startedOn ? (branch.startedOn > from ? branch.startedOn : from) : null;
    const counts = zero();
    const perDay = new Map<string, CoverageCounts>();
    const day = (d: string) => {
      let c = perDay.get(d);
      if (!c) perDay.set(d, (c = zero()));
      return c;
    };
    const counted = (d: string) => countedFrom !== null && d >= countedFrom && d <= to;

    for (const [, bill] of bills) {
      if (bill.branch !== branch.code || !counted(bill.date)) continue;
      day(bill.date).bills += 1;
      if (bill.device) day(bill.date).deviceBills += 1;
    }
    const matched = new Set<string>();
    for (const s of input.sessions) {
      if (s.branch !== branch.code || !counted(s.date)) continue;
      const c = day(s.date);
      c.sessions += 1;
      if (s.state === 'COMPLETED') c.bought += 1;
      else if (s.outcome === 'CUSTOMER_CANCELLED') c.cancelled += 1;
      else c.open += 1;
      if (!s.posBillNo) continue;
      c.withBill += 1;
      const bill = bills.get(s.posBillNo);
      if (!bill) c.billNotFound += 1;
      else if (bill.branch !== branch.code || !counted(bill.date)) c.matchedElsewhere += 1;
      else if (!matched.has(s.posBillNo)) {
        // a bill counts once, on its own day, even if two sessions point at it (a re-opened order)
        matched.add(s.posBillNo);
        day(bill.date).matched += 1;
        if (bill.device) day(bill.date).matchedDevice += 1;
      }
    }
    for (const [d, c] of perDay) {
      add(counts, c);
      const target = byDay.get(d);
      if (target) add(target, c);
    }
    add(total, counts);
    return { ...branch, countedFrom, ...counts };
  });
  return {
    from,
    to,
    branches,
    days: days.map((date) => ({ date, ...(byDay.get(date) ?? zero()) })),
    total,
    latestBillAt,
  };
}
