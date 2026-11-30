import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatBaht, fromPriceText, lowestPrice } from '../src/features/session/price.ts';

test('formatBaht: baht with thousands separators; nothing for a missing, zero or broken price (D199)', () => {
  assert.equal(formatBaht(52900), '฿52,900');
  assert.equal(formatBaht('52900'), '฿52,900');
  assert.equal(formatBaht('52900.00'), '฿52,900');
  assert.equal(formatBaht(990.5), '฿990.5');
  for (const bad of [null, undefined, 0, -1, Number.NaN, '', 'abc']) assert.equal(formatBaht(bad), null, String(bad));
});

test('lowestPrice: the "starting from" price of the SKUs shown; SKUs without a price are skipped (D199)', () => {
  const sku = (id, price) => ({ id, sku: id, name: id, price });
  assert.equal(lowestPrice([sku('a', 56900), sku('b', '52900'), sku('c', null), sku('d', 0)]), 52900);
  assert.equal(lowestPrice([sku('a', null), sku('b', undefined)]), null);
  assert.equal(lowestPrice([]), null);
});

test('fromPriceText: "เริ่มต้น ฿x", or nothing when no SKU has a price (D199)', () => {
  assert.equal(fromPriceText([{ id: 'a', sku: 'a', name: 'a', price: 52900 }]), 'เริ่มต้น ฿52,900');
  assert.equal(fromPriceText([{ id: 'a', sku: 'a', name: 'a' }]), '');
});
