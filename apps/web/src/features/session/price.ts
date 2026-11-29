import type { CatalogSku } from './catalog';

/**
 * D199: label prices on the product picker. Prices come from warroom (FileMaker's label price) through
 * `GET /products`; SES shows them only here, never on receipts or orders (D58).
 */

/** "฿52,900"; null for a missing, zero or broken price. */
export function formatBaht(price: number | null | undefined): string | null {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return null;
  return `฿${price.toLocaleString('th-TH')}`;
}

/** The lowest label price among these SKUs ("starting from"), or null when none has one. */
export function lowestPrice(skus: readonly CatalogSku[]): number | null {
  let low: number | null = null;
  for (const s of skus) {
    const p = typeof s.price === 'number' && Number.isFinite(s.price) && s.price > 0 ? s.price : null;
    if (p !== null && (low === null || p < low)) low = p;
  }
  return low;
}

/** "เริ่มต้น ฿52,900" from the lowest price of these SKUs; empty when none has a price. */
export function fromPriceText(skus: readonly CatalogSku[]): string {
  const text = formatBaht(lowestPrice(skus));
  return text ? `เริ่มต้น ${text}` : '';
}
