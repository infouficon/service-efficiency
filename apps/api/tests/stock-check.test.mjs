import assert from 'node:assert/strict';
import { test } from 'node:test';

const { StockCheckService, distanceKm, looksLikeSerial } = await import('../dist/stock-check/stock-check.service.js');
const { ForbiddenException } = await import('@nestjs/common');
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
const serials = (answer = { status: 'ok', sn: 'X', unit: null }, calls = []) => ({
  calls,
  async locate(user, sn) {
    calls.push(sn);
    if (answer === 'forbidden') throw new ForbiddenException('no');
    return answer;
  },
});
const promo = { upc: sku.upc, normalPrice: 59900, discountedPrice: 55900, proStart: '01/12/2026', proEnd: '31/12/2026' };
const noon = new Date('2026-12-24T05:00:00Z');

test('D221: own branch first, then nearest; no position goes last; no row in SES = null stock', async () => {
  const out = await new StockCheckService(prisma, products, fa([promo]), serials()).check({ branchId: 'b1' }, sku.upc, noon);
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
  const svc = (o) => new StockCheckService(prisma, products, fa(o), serials());
  const on = await svc([promo]).check({ branchId: 'b1' }, sku.upc, noon);
  assert.equal(on.promotion.discountedPrice, 55900);
  assert.equal(on.promotionStatus, 'ok');
  // 2026-12-31 17:30Z is already 1 Jan in Bangkok
  const after = await svc([promo]).check({ branchId: 'b1' }, sku.upc, new Date('2026-12-31T17:30:00Z'));
  assert.equal(after.promotion, null);
  assert.equal(after.promotionStatus, 'ok');
});

test('D221: Floor Assist down or not set up says "unavailable", stock still shown', async () => {
  for (const f of [fa([], true), fa([], false, false)]) {
    const out = await new StockCheckService(prisma, products, f, serials()).check({ branchId: 'b1' }, sku.upc, noon);
    assert.equal(out.promotionStatus, 'unavailable');
    assert.equal(out.promotion, null);
    assert.equal(out.branches.length, 5);
  }
});

test('D221: a barcode SES does not know is "not found" (the promotion is still looked up); staff without branch', async () => {
  const unknown = await new StockCheckService(prisma, products, fa([{ ...promo, upc: '999' }]), serials()).check({ branchId: 'b1' }, '999', noon);
  assert.equal(unknown.found, false);
  assert.equal(unknown.promotion.discountedPrice, 55900);
  const noBranch = await new StockCheckService(prisma, products, fa([]), serials()).check({ branchId: null }, sku.sku, noon);
  assert.equal(noBranch.hasOwnBranch, false);
  assert.deepEqual(noBranch.branches.map((b) => b.code), ['B1', 'B2', 'B3', 'B4', 'B5']);
});

test('D221: distance is straight-line km', () => {
  const km = distanceKm({ latitude: 13.7563, longitude: 100.5018 }, { latitude: 18.7883, longitude: 98.9853 });
  assert.ok(km > 560 && km < 600);
});

const svc = (answer, calls) => new StockCheckService(prisma, products, fa([promo]), serials(answer, calls));
const unit = { branchCode: 'B2', branchName: 'Branch B2', status: 'ready', upc: sku.upc };

test('D223: a UPC is found in SES first, FileMaker is not asked', async () => {
  const calls = [];
  const out = await svc({ status: 'ok', sn: 'X', unit }, calls).check({ branchId: 'b1' }, sku.upc, noon);
  assert.equal(out.found, true);
  assert.equal(out.serial, null);
  assert.deepEqual(calls, []);
});

test('D223: a Serial No. gives the product, the stock table and the branch that holds the unit', async () => {
  const calls = [];
  const out = await svc({ status: 'ok', sn: 'F4GXYZ123456', unit }, calls).check({ branchId: 'b1' }, 'f4gxyz123456', noon);
  assert.deepEqual(calls, ['F4GXYZ123456']);
  assert.equal(out.found, true);
  assert.equal(out.product.name, 'iPhone 17 Pro 1TB');
  assert.equal(out.serial.state, 'found');
  assert.equal(out.serial.branchCode, 'B2');
  assert.deepEqual(out.branches.filter((b) => b.holdsSerial).map((b) => b.code), ['B2']);
  assert.equal(out.promotion.discountedPrice, 55900);
});

test('D223: FileMaker off, down, not knowing the serial, or a role that may not ask', async () => {
  const run = (answer) => svc(answer).check({ branchId: 'b1' }, 'F4GXYZ123456', noon);
  const off = await run({ status: 'off', reason: 'ปิดอยู่' });
  assert.equal(off.found, false);
  assert.deepEqual([off.serial.state, off.serial.reason], ['unavailable', 'ปิดอยู่']);
  assert.equal((await run({ status: 'ok', sn: 'X', unit: null })).serial.state, 'not-found');
  assert.equal((await run('forbidden')).serial.state, 'unavailable');
  // FileMaker knows a product SES has no SKU for: not found, the serial answer still shows where it is
  const odd = await run({ status: 'ok', sn: 'X', unit: { ...unit, upc: '000' } });
  assert.equal(odd.found, false);
  assert.equal(odd.serial.state, 'found');
});

test('D223: what looks like a serial or an IMEI', () => {
  for (const ok of ['356938035643809', 'F4GXYZ123456', 'c02abcd1234']) assert.equal(looksLikeSerial(ok), true, ok);
  for (const no of ['195950628456', '8859703447184', 'MG8P4ZP/A', 'ABC', '']) assert.equal(looksLikeSerial(no), false, no);
});
