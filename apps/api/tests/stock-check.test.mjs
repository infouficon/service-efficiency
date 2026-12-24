import assert from 'node:assert/strict';
import { test } from 'node:test';

const { StockCheckService, distanceKm } = await import('../dist/stock-check/stock-check.service.js');
const { FloorAssistError } = await import('../dist/recommendations/floor-assist.client.js');

const branch = (id, code, latitude, longitude) => ({ id, code, name: `Branch ${code}`, active: true, latitude, longitude });
const branches = [
  branch('b1', 'B1', 13.75, 100.5), // own
  branch('b2', 'B2', 13.8, 100.55), // near
  branch('b3', 'B3', 18.79, 98.98), // far (Chiang Mai)
  branch('b4', 'B4', null, null), // no position
  branch('b5', 'B5', 13.9, 100.6),
];
const sku = { id: 's1', sku: 'MG8P4ZP/A', upc: '195950628456', name: 'iPhone 17 Pro 1TB', price: 59900, model: { name: 'iPhone 17 Pro' } };

const prisma = {
  productSku: { findFirst: async ({ where }) => (where.OR.some((o) => o.upc === sku.upc || o.sku === sku.sku) ? sku : null) },
  branch: { findMany: async () => branches },
};
const products = {
  stockAcrossBranches: async () => [
    { branchId: 'b1', stock: 0, source: 'erp', asOf: null },
    { branchId: 'b2', stock: 3, source: 'erp', asOf: null },
    { branchId: 'b3', stock: 9, source: 'manual', asOf: null },
  ],
};
const fa = (overlays, fail = false, configured = true) => ({
  configured,
  async get() {
    if (fail) throw new FloorAssistError('down');
    return { overlays };
  },
});
const promo = { upc: sku.upc, normalPrice: 59900, discountedPrice: 55900, proStart: '01/12/2026', proEnd: '31/12/2026' };
const noon = new Date('2026-12-24T05:00:00Z');

test('D221: own branch first, then nearest; no position goes last; no row in SES = null stock', async () => {
  const out = await new StockCheckService(prisma, products, fa([promo])).check('b1', sku.upc, noon);
  assert.equal(out.found, true);
  assert.deepEqual(out.branches.map((b) => b.code), ['B1', 'B2', 'B5', 'B3', 'B4']);
  assert.equal(out.branches[0].isOwn, true);
  assert.equal(out.branches[0].stock, 0);
  assert.equal(out.branches[1].stock, 3);
  assert.equal(out.branches[2].stock, null);
  assert.equal(out.branches[4].distanceKm, null);
  assert.ok(out.branches[1].distanceKm < out.branches[2].distanceKm);
  assert.equal(out.product.price, 59900);
});

test('D221: the promotion counts only inside its dates (Bangkok day from the server)', async () => {
  const svc = (o) => new StockCheckService(prisma, products, fa(o));
  const on = await svc([promo]).check('b1', sku.upc, noon);
  assert.equal(on.promotion.discountedPrice, 55900);
  assert.equal(on.promotionStatus, 'ok');
  // 2026-12-31 17:30Z is already 1 Jan in Bangkok
  const after = await svc([promo]).check('b1', sku.upc, new Date('2026-12-31T17:30:00Z'));
  assert.equal(after.promotion, null);
  assert.equal(after.promotionStatus, 'ok');
});

test('D221: Floor Assist down or not set up says "unavailable", stock still shown', async () => {
  for (const f of [fa([], true), fa([], false, false)]) {
    const out = await new StockCheckService(prisma, products, f).check('b1', sku.upc, noon);
    assert.equal(out.promotionStatus, 'unavailable');
    assert.equal(out.promotion, null);
    assert.equal(out.branches.length, 5);
  }
});

test('D221: a barcode SES does not know is "not found" (the promotion is still looked up); staff without branch', async () => {
  const unknown = await new StockCheckService(prisma, products, fa([{ ...promo, upc: '999' }])).check('b1', '999', noon);
  assert.equal(unknown.found, false);
  assert.equal(unknown.promotion.discountedPrice, 55900);
  const noBranch = await new StockCheckService(prisma, products, fa([])).check(null, sku.sku, noon);
  assert.equal(noBranch.hasOwnBranch, false);
  assert.deepEqual(noBranch.branches.map((b) => b.code), ['B1', 'B2', 'B3', 'B4', 'B5']);
});

test('D221: distance is straight-line km', () => {
  const km = distanceKm({ latitude: 13.7563, longitude: 100.5018 }, { latitude: 18.7883, longitude: 98.9853 });
  assert.ok(km > 560 && km < 600);
});
