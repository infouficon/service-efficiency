import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatPrice, lowestPrice } from '../src/features/session/catalog.ts';

test('formatPrice: baht with thousands separators; nothing for a missing, zero or broken price (D199)', () => {
  assert.equal(formatPrice(52900), '฿52,900');
  assert.equal(formatPrice(990.5), '฿990.5');
  for (const bad of [null, undefined, 0, -1, Number.NaN]) assert.equal(formatPrice(bad), null, String(bad));
});

test('lowestPrice: the "starting from" price of the SKUs shown; SKUs without a price are skipped (D199)', () => {
  const sku = (id, price) => ({ id, sku: id, name: id, price });
  assert.equal(lowestPrice([sku('a', 56900), sku('b', 52900), sku('c', null), sku('d', 0)]), 52900);
  assert.equal(lowestPrice([sku('a', null), sku('b', undefined)]), null);
  assert.equal(lowestPrice([]), null);
});
