import type { CatalogSku } from './catalog';

/**
 * D199: label prices on the product picker. Prices come from warroom (FileMaker's label price) through
 * `GET /products`; SES shows them only here, never on receipts or orders (D58).
 */

/** "฿52,900"; null for a missing, zero or broken price. Accepts number or string decimal. */
export function formatBaht(price: number | string | null | undefined): string | null {
  if (price === null || price === undefined) return null;
  const num = typeof price === 'string' ? Number(price) : price;
  if (typeof num !== 'number' || !Number.isFinite(num) || num <= 0) return null;
  return `฿${num.toLocaleString('th-TH')}`;
}

/** The lowest label price among these SKUs ("starting from"), or null when none has one. */
export function lowestPrice(skus: readonly CatalogSku[]): number | null {
  let low: number | null = null;
  for (const s of skus) {
    if (s.price === null || s.price === undefined) continue;
    const num = typeof s.price === 'string' ? Number(s.price) : s.price;
    const p = typeof num === 'number' && Number.isFinite(num) && num > 0 ? num : null;
    if (p !== null && (low === null || p < low)) low = p;
  }
  return low;
}

/** "เริ่มต้น ฿52,900" from the lowest price of these SKUs; empty when none has a price. */
export function fromPriceText(skus: readonly CatalogSku[]): string {
  const text = formatBaht(lowestPrice(skus));
  return text ? `เริ่มต้น ${text}` : '';
}
