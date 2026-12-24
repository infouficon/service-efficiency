import { OUT_OF_STOCK_REASON } from '../../constants/options.ts';

/**
 * D225: STAFF cancelled an order. When the reason is "no stock", the pre-interested form comes before the survey; for any other
 * reason the survey opens at once, as before.
 */
export function asksPreInterestFirst(reason: string | null | undefined): boolean {
  return reason === OUT_OF_STOCK_REASON;
}
