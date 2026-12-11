/**
 * Stock voice alert: the stock team walks the shelves and does not watch the screen, so while an order waits for
 * somebody to press "start" the page speaks it out, again every `STOCK_ALERT_INTERVAL_MS`, until it is taken.
 */
export const STOCK_ALERT_INTERVAL_MS = 10_000;

/** "A012" is read letter by letter and digit by digit, so "012" is not heard as "twelve". */
function spellQueue(queue: string): string {
  return queue.trim().split('').join(' ');
}

/** What to say for the orders still waiting; `null` when nothing waits. One order is named, several are counted. */
export function stockAlertPhrase(waiting: { queue: string }[]): string | null {
  if (waiting.length === 0) return null;
  if (waiting.length === 1) return `ออเดอร์ ${spellQueue(waiting[0].queue)} โปรดรับงาน`;
  return `มี ${waiting.length} ออเดอร์รอรับงาน`;
}
