import { OUT_OF_STOCK_REASON } from '../../constants/options.ts';

/**
 * D225: STAFF cancelled an order. When the reason is "no stock", the pre-interested form comes before the survey; for any other
 * reason the survey opens at once, as before.
 */
export function asksPreInterestFirst(reason: string | null | undefined): boolean {
  return reason === OUT_OF_STOCK_REASON;
}

export type StatusFilter = 'ALL' | 'WAITING' | 'CONTACTED' | 'CLOSED';

/** The filter tabs, "ทั้งหมด" first (D227). */
export const statusFilters: StatusFilter[] = ['ALL', 'WAITING', 'CONTACTED', 'CLOSED'];

/** How many rows each tab shows; the numbers always match the list below because both come from the same rows. */
export function countByFilter(rows: { status: string }[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = { ALL: rows.length, WAITING: 0, CONTACTED: 0, CLOSED: 0 };
  for (const r of rows) {
    if (r.status === 'WAITING' || r.status === 'CONTACTED' || r.status === 'CLOSED') counts[r.status] += 1;
  }
  return counts;
}

export function filterRows<T extends { status: string }>(rows: T[], filter: StatusFilter): T[] {
  return filter === 'ALL' ? rows : rows.filter((r) => r.status === filter);
}
