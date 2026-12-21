// D209: stock between warroom snapshots, read from the ERP's OData as deltas.
import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.test', override: true });

const delta = await import('../dist/warroom/stock-delta.service.js');
const products = await import('../dist/products/products.service.js');
const { PrismaService } = await import('../dist/prisma/prisma.service.js');

// ---------------------------------------------------------------------------
// Pure rules
// ---------------------------------------------------------------------------
test('FileMaker time: Bangkok wall time with a Z, both ways', () => {
  assert.equal(delta.fmLiteral(new Date('2026-12-15T07:00:00Z')), '2026-12-15T14:00:00Z');
  assert.equal(delta.fmInstant('2026-12-15T14:00:00Z').toISOString(), '2026-12-15T07:00:00.000Z');
  assert.equal(delta.fmInstant('2026-12-15 22:03:43').toISOString(), '2026-12-15T15:03:43.000Z');
  assert.equal(delta.fmInstant(''), null);
  assert.equal(delta.fmInstant(null), null);
  assert.equal(delta.parseDeltaMode(' ON '), 'on');
  assert.equal(delta.parseDeltaMode('shadow'), 'shadow');
  assert.equal(delta.parseDeltaMode('yes'), 'off');
});

test('window query: literal $ options, %20 spaces, : kept, $skip only when paging', () => {
  const from = new Date('2026-12-15T07:00:00Z');
  const to = new Date('2026-12-15T07:02:00Z');
  const q = delta.windowQuery('stock', from, to, 0);
  assert.ok(q.startsWith('$filter=_ModificationTimestamp%20ge%202026-12-15T14:00:00Z%20and%20_ModificationTimestamp%20lt%202026-12-15T14:02:00Z&'));
  assert.ok(q.includes('&$select=product_sn,product_upc,BranchStore_id,status,qty,_ModificationTimestamp,_CreationTimestamp&$top=500'));
  assert.ok(!q.includes('%24') && !q.includes('+') && !q.includes('$skip'));
  assert.ok(delta.windowQuery('bill', from, to, 500).endsWith('&$top=500&$skip=500'));
  assert.ok(decodeURIComponent(delta.windowQuery('bill', from, to, 0, 500, from)).includes(' and _CreationTimestamp ge '), 'D212');
});

const SNAP = new Date('2026-12-15T05:30:00Z');
const NEW_SINCE = new Date(SNAP.getTime() - 30 * 60_000);
const branches = [
  { id: 'b1', code: 'IS-A', erpBranchId: 11 },
  { id: 'b2', code: 'IS-B', erpBranchId: 12 },
  { id: 'hand', code: 'HAND', erpBranchId: null },
];
const skuByPart = new Map([
  ['p1/a', 's1'],
  ['p2/a', 's2'],
]);
const partByUpc = new Map([
  ['upc1', 'P1/A'],
  ['upc2', 'P2/A'],
]);
const base = (sn, branchCode, o = {}) => [
  sn,
  { sn, branchCode, partNo: o.part ?? 'P1/A', stockType: o.type ?? 'ready', status: o.status ?? o.type ?? 'ready', qty: o.qty ?? 1 },
];
const unit = (sn, o = {}) => ({
  sn,
  status: 'status' in o ? o.status : 'ready',
  erpBranchId: 'branch' in o ? o.branch : 11,
  upc: o.upc ?? 'upc1',
  qty: o.qty ?? 1,
  stockModAt: 'stock' in o ? o.stock : new Date('2026-12-15T06:00:00Z'),
  stockCreatedAt: 'created' in o ? o.created : new Date('2025-01-01T00:00:00Z'),
  billStatus: o.bill ?? null,
  billCreatedAt: 'billCreated' in o ? o.billCreated : new Date('2026-12-15T06:30:00Z'),
});
const run = (units, baseline) =>
  delta.adjustments(units, new Map(baseline), branches, skuByPart, partByUpc, NEW_SINCE);
const flat = (adj) => Object.fromEntries([...adj.byKey].map(([k, v]) => [k.replace('\u0000', '|'), v]));

test('adjustments: sold on a complete bill even while FileMaker still says ready', () => {
  const adj = run([unit('A', { bill: 'complete' })], [base('A', 'IS-A')]);
  assert.deepEqual(flat(adj), { 'b1|s1': -1 });
  // seen only on the bill line, no stock row since the snapshot: still sold
  assert.deepEqual(flat(run([unit('A', { stock: null, status: null, bill: 'complete' })], [base('A', 'IS-A')])), { 'b1|s1': -1 });
  // an old bill line FileMaker re-stamped (a sale from before the snapshot, unit still ready): not sold again
  assert.deepEqual(flat(run([unit('A', { bill: 'complete', billCreated: new Date('2026-11-26T13:51:22Z') })], [base('A', 'IS-A')])), {});
  assert.deepEqual(
    flat(run([unit('A', { stock: null, status: null, bill: 'complete', billCreated: new Date('2026-12-09T02:49:57Z') })], [base('A', 'IS-A')])),
    {},
    'old bill line seen alone: nothing',
  );
  // a bill line that is not complete, and no stock row: nothing known
  const none = run([unit('A', { stock: null, status: null, bill: 'cancel' })], [base('A', 'IS-A')]);
  assert.deepEqual(flat(none), {});
  assert.equal(none.skipped, 1);
});

test('adjustments: a re-stamp of an unchanged row adds nothing; moves and transfers do', () => {
  assert.deepEqual(flat(run([unit('A')], [base('A', 'IS-A')])), {}, 're-stamp');
  assert.deepEqual(flat(run([unit('A', { status: 'transfer' })], [base('A', 'IS-A')])), { 'b1|s1': -1 }, 'sent away');
  assert.deepEqual(
    flat(run([unit('A', { branch: 12 })], [base('A', 'IS-A', { type: 'transfer', status: 'transfer' })])),
    { 'b2|s1': 1 },
    'transfer received at the other branch',
  );
  assert.deepEqual(flat(run([unit('A', { branch: 99 })], [base('A', 'IS-A')])), { 'b1|s1': -1 }, 'moved to a branch SES does not have');
  assert.deepEqual(flat(run([unit('A', { status: 'sold' })], [base('A', 'IS-A', { qty: 2 })])), { 'b1|s1': -2 }, 'snapshot quantity');
});

test('adjustments: a serial the snapshot lacks counts only when its row is new', () => {
  assert.deepEqual(
    flat(run([unit('N', { upc: 'UPC2', created: new Date('2026-12-15T06:10:00Z') })], [])),
    { 'b1|s2': 1 },
    'received after the snapshot (part found by UPC, any case)',
  );
  assert.deepEqual(
    flat(run([unit('OLD')], [])),
    {},
    'an old row missing from the snapshot is a unit sold before it, re-stamped: not brought back',
  );
});

test('adjustments: what SES cannot follow is left to the snapshot', () => {
  const adj = run(
    [unit('X', { upc: 'nope' }), unit('H', { branch: 11 })],
    [base('H', 'HAND')],
  );
  assert.deepEqual(flat(adj), {});
  assert.equal(adj.skipped, 2, 'unknown part; a branch matched only by code');
});

test('availability: erpReady + erpDelta only when measured against this snapshot and the delta is settled', () => {
  const asOf = new Date('2026-12-15T05:30:00Z');
  const inv = { branchId: 'b', skuId: 's', erpReady: 5, erpAsOf: asOf, outOfStockAt: null, erpDelta: -2, erpDeltaBase: asOf };
  const settled = new Date('2026-12-15T08:00:00Z');
  const now = new Date('2026-12-15T08:05:00Z');
  assert.equal(products.availableUnits(inv, new Map(), now, settled), 3);
  assert.equal(products.availableUnits(inv, new Map(), now, null), 5, 'delta not in use (shadow, stale or untrusted)');
  assert.equal(
    products.availableUnits({ ...inv, erpDeltaBase: new Date('2026-12-15T02:30:00Z') }, new Map(), now, settled),
    5,
    'measured against another snapshot',
  );
  assert.equal(products.availableUnits({ ...inv, erpDelta: -9 }, new Map(), now, settled), 0, 'never negative');
  const map = (completedAt) => new Map([['b\u0000s', [{ branchId: 'b', skuId: 's', completedAt }]]]);
  assert.equal(products.availableUnits(inv, map(new Date('2026-12-15T07:00:00Z')), now, settled), 3, 'sale already in the delta');
  assert.equal(products.availableUnits(inv, map(new Date('2026-12-15T08:02:00Z')), now, settled), 2, 'completed after settle: still held');
  assert.equal(products.availableUnits(inv, map(null), now, settled), 2, 'open session holds a unit');
});

// ---------------------------------------------------------------------------
// The run against MySQL and a fake OData server
// ---------------------------------------------------------------------------
test('a run reads both feeds, keeps the newest per serial, and stores the difference per branch and SKU', async (t) => {
  const db = new PrismaService();
  try {
    await db.$connect();
  } catch {
    t.skip('test database not reachable');
    return;
  }
  const tag = randomUUID().slice(0, 6).toUpperCase();
  const now = new Date();
  const applied = new Date(Math.floor((now.getTime() - 3600_000) / 1000) * 1000);
  const lit = (d) => delta.fmLiteral(d);
  const after = new Date(applied.getTime() + 10 * 60_000);
  const requests = [];
  let stockRows = [];
  let billRows = [];
  /** a mass re-stamp of one feed ('stock' | 'bill'): every page of every window is full */
  let fullPages = null;
  /** an ERP batch re-stamp of the stock table at this time: windows holding it are full, the others hold no stock rows */
  let batchAt = null;
  const server = http.createServer((req, res) => {
    requests.push(req.url);
    const url = new URL(req.url, 'http://x');
    assert.ok(!req.url.includes('%24'), 'option names keep a literal $');
    const top = Number(url.searchParams.get('$top'));
    const skip = Number(url.searchParams.get('$skip') ?? 0);
    const filter = url.searchParams.get('$filter');
    const m = /^_ModificationTimestamp ge (\S+Z) and _ModificationTimestamp lt (\S+Z)(?: and _CreationTimestamp ge (\S+Z))?$/.exec(filter);
    assert.ok(m, filter);
    const feed = url.pathname.endsWith('/ProductStore_detail') ? 'stock' : 'bill';
    const rows = feed === 'stock' ? stockRows : billRows;
    const full = () =>
      Array.from({ length: top }, (_, i) => ({ product_sn: `${tag}-F${skip + i}`, status: 'ready', BranchStore_id: 11, qty: 1, product_upc: 'none', _ModificationTimestamp: lit(after) }));
    let page;
    if (fullPages === feed) page = full();
    else if (batchAt && feed === 'stock') page = m[1] <= lit(batchAt) && lit(batchAt) < m[2] ? full() : [];
    // D212: FileMaker applies the creation filter before paging
    else page = rows.filter((r) => !m[3] || (r._CreationTimestamp ?? '') >= m[3]).slice(skip, skip + top);
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ value: page }));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = {
    STOCK_DELTA: 'shadow',
    WARROOM_STOCK_MODE: 'on',
    WARROOM_DATABASE_URL: 'postgres://stub',
    ERP_ODATA_BASE_URL: `http://127.0.0.1:${server.address().port}/fmi/odata/v4/UFService`,
    ERP_ODATA_USER: 'u',
    ERP_ODATA_PASS: 'p',
    SERIAL_CHECK_QUIET: '',
  };
  const config = { get: (k) => env[k] };
  const service = new delta.StockDeltaService(db, config);
  let baseline = new Map();
  service.baselineReader = async () => baseline;
  service.snapshotReader = async () => applied;

  const created = { branches: [], skus: [] };
  try {
    await db.erpStockDeltaState.deleteMany({});
    await db.erpStockUnit.deleteMany({});
    const B1 = `DT-${tag}-1`;
    const B2 = `DT-${tag}-2`;
    const id1 = 900000 + Math.floor(Math.random() * 50000);
    const id2 = id1 + 1;
    const b1 = await db.branch.create({ data: { code: B1, name: B1, phone: '', active: true, erpBranchId: id1 } });
    const b2 = await db.branch.create({ data: { code: B2, name: B2, phone: '', active: true, erpBranchId: id2 } });
    created.branches.push(b1.id, b2.id);
    const P1 = `DT${tag}1/A`;
    const P2 = `DT${tag}2/A`;
    const product = await db.product.create({
      data: {
        category: 'iPhone',
        name: `Delta ${tag}`,
        active: true,
        models: {
          create: {
            name: `Delta ${tag}`,
            active: true,
            skus: { create: [{ sku: P1, name: 'p1', active: true, upc: `U1${tag}` }, { sku: P2, name: 'p2', active: true, upc: `U2${tag}` }] },
          },
        },
      },
      include: { models: { include: { skus: true } } },
    });
    const [s1, s2] = product.models[0].skus.sort((a, b) => a.sku.localeCompare(b.sku));
    created.skus.push(s1.id, s2.id);
    created.product = product.id;
    const inv = async (branchId, skuId, erpReady) =>
      db.branchInventory.upsert({
        where: { branchId_skuId: { branchId, skuId } },
        create: { branchId, skuId, stock: 0, active: true, erpReady, erpTransfer: 0, erpAsOf: applied },
        update: { erpReady, erpTransfer: 0, erpAsOf: applied },
      });
    await inv(b1.id, s1.id, 2);
    await inv(b2.id, s1.id, 1);
    await inv(b1.id, s2.id, 0);
    await inv(b2.id, s2.id, 0);

    const sn = (x) => `${tag}-${x}`;
    baseline = new Map([
      [sn('A'), { sn: sn('A'), branchCode: B1, partNo: P1, stockType: 'ready', status: 'ready', qty: 1 }],
      [sn('B'), { sn: sn('B'), branchCode: B1, partNo: P1, stockType: 'ready', status: 'ready', qty: 1 }],
      [sn('C'), { sn: sn('C'), branchCode: B1, partNo: P1, stockType: 'transfer', status: 'transfer', qty: 1 }],
      [sn('D'), { sn: sn('D'), branchCode: B2, partNo: P1, stockType: 'ready', status: 'ready', qty: 1 }],
    ]);
    const stock = (x, o) => ({
      product_sn: sn(x),
      status: o.status ?? 'ready',
      BranchStore_id: o.branch ?? id1,
      qty: 1,
      product_upc: o.upc ?? `U1${tag}`,
      _ModificationTimestamp: lit(o.at ?? after),
      _CreationTimestamp: lit(o.created ?? new Date('2025-01-01T00:00:00Z')),
    });
    stockRows = [
      stock('A', {}), // re-stamp
      stock('C', { branch: id2 }), // transfer received at B2
      stock('D', { status: 'transfer', branch: id2 }), // sent away from B2
      stock('E', { upc: `U2${tag}`, created: after }), // received at B1 after the snapshot
      stock('F', {}), // old row the snapshot lacks: sold before it
    ];
    billRows = [
      { product_sn: sn('B'), invBill: 'B-1', invStatus: 'complete', _ModificationTimestamp: lit(after), _CreationTimestamp: lit(after) },
      { product_sn: sn('B'), invBill: 'B-1', invStatus: null, _ModificationTimestamp: lit(new Date(after.getTime() - 5000)), _CreationTimestamp: lit(after) },
      // an old bill re-stamped tonight: its unit (A) is still ready
      { product_sn: sn('A'), invBill: 'OLD-1', invStatus: 'complete', _ModificationTimestamp: lit(after), _CreationTimestamp: lit(new Date('2026-11-26T13:51:22Z')) },
    ];

    await t.test('waits while warroom holds a snapshot SES has not applied', async () => {
      service.snapshotReader = async () => new Date(applied.getTime() + 3600_000);
      const s = await service.runOnce(now);
      assert.match(s.note, /snapshot/);
      assert.equal(requests.length, 0);
      service.snapshotReader = async () => applied;
    });

    let s1Adjusted = -1;
    await t.test('first run: both feeds read from 30 minutes before the snapshot; differences stored', async () => {
      const s = await service.runOnce(now);
      assert.equal(s.stock.requests, 1);
      assert.equal(s.bill.requests, 1);
      assert.equal(s.units, 6);
      const first = new URL(requests[0], 'http://x').searchParams.get('$filter');
      assert.ok(first.includes(`ge ${lit(new Date(applied.getTime() - 30 * 60_000))}`));
      assert.ok(!first.includes('_CreationTimestamp'), 'stock rows: every change counts');
      const bill = new URL(requests.find((r) => r.includes('/POS_front_sale_detail')), 'http://x').searchParams.get('$filter');
      assert.ok(
        bill.endsWith(` and _CreationTimestamp ge ${lit(new Date(applied.getTime() - 30 * 60_000))}`),
        'D212: bill lines only from 30 minutes before the snapshot on',
      );
      const unitB = await db.erpStockUnit.findUnique({ where: { sn: sn('B') } });
      assert.equal(unitB.billStatus, 'complete', 'the newer bill line wins over the older empty one');
      const row = (branchId, skuId) => db.branchInventory.findUnique({ where: { branchId_skuId: { branchId, skuId } } });
      assert.equal((await row(b1.id, s1.id)).erpDelta, -1, 'B sold on a bill; A re-stamped; F not brought back');
      assert.equal((await row(b2.id, s1.id)).erpDelta, 0, 'C arrived, D left');
      assert.equal((await row(b1.id, s2.id)).erpDelta, 1, 'E received');
      assert.equal((await row(b1.id, s1.id)).erpDeltaBase.getTime(), applied.getTime());
      assert.ok(s.rowsWritten >= 2, 'D216: the rows whose numbers changed were written');
      s1Adjusted = s.rowsAdjusted;
      const st = await service.status();
      assert.equal(st.mode, 'shadow');
      assert.equal(st.inUse, false, 'shadow never drives the screen');
      assert.equal(st.readUpTo, now.toISOString());
    });

    await t.test('the next run starts 5 minutes before the end of the last window', async () => {
      requests.length = 0;
      const later = new Date(now.getTime() + 120_000);
      const again = await service.runOnce(later);
      const f = new URL(requests[0], 'http://x').searchParams.get('$filter');
      assert.ok(f.includes(`ge ${lit(new Date(now.getTime() - 5 * 60_000))} and _ModificationTimestamp lt ${lit(later)}`));
      assert.equal(again.rowsWritten, 0, 'D216: nothing changed, so no BranchInventory row is written (or locked)');
      assert.equal(again.rowsAdjusted, s1Adjusted, 'the same rows still carry a delta');
    });

    await t.test('on: staff numbers use the delta while it is fresh', async () => {
      env.STOCK_DELTA = 'on';
      const settled = await delta.deltaSettledAt(db, config, new Date(now.getTime() + 180_000));
      assert.ok(settled, 'fresh and trusted');
      assert.equal(await delta.deltaSettledAt(db, config, new Date(now.getTime() + 60 * 60_000)), null, 'stale');
      env.STOCK_DELTA = 'shadow';
      assert.equal(await delta.deltaSettledAt(db, config, new Date(now.getTime() + 180_000)), null, 'shadow');
    });

    await t.test('another container holding the lock: no run', async () => {
      await db.erpStockDeltaState.update({ where: { id: 1 }, data: { lockedUntil: new Date(now.getTime() + 3600_000) } });
      assert.equal(await service.runOnce(new Date(now.getTime() + 240_000)), null);
      await db.erpStockDeltaState.update({ where: { id: 1 }, data: { lockedUntil: null } });
    });

    await t.test('two containers: a scheduled run waits for the interval since the last run anywhere; a failure pauses all', async () => {
      const other = new delta.StockDeltaService(db, config);
      other.baselineReader = service.baselineReader;
      other.snapshotReader = service.snapshotReader;
      const last = (await db.erpStockDeltaState.findUnique({ where: { id: 1 } })).lastRunAt;
      assert.equal(await other.runOnce(new Date(last.getTime() + 60_000), true), null, 'only a minute since the last run');
      const paused = new Date(last.getTime() + 3600_000);
      await db.erpStockDeltaState.update({ where: { id: 1 }, data: { pausedUntil: paused } });
      assert.equal(await other.runOnce(new Date(last.getTime() + 180_000), true), null, 'paused by the other container');
      assert.equal(await other.runOnce(new Date(last.getTime() + 180_000)), null, 'a manual run respects the pause too');
      assert.equal((await other.status()).pausedUntil, paused.toISOString());
      await db.erpStockDeltaState.update({ where: { id: 1 }, data: { pausedUntil: null } });
    });

    await t.test('an ERP batch re-stamp of the stock table: read in narrowing slices, only its minute skipped', async () => {
      service.sliceCap = 1000;
      const keep = { stockRows, billRows };
      stockRows = [];
      billRows = [];
      const start = new Date(Math.floor((now.getTime() + 3600_000) / 60_000) * 60_000);
      const end = new Date(start.getTime() + 10 * 60_000);
      batchAt = new Date(start.getTime() + 8 * 60_000 + 30_000);
      await db.erpStockDeltaState.update({
        where: { id: 1 },
        data: { untrusted: null, stockFrom: start, stockTo: null, stockSkip: 0, billFrom: start, billTo: null, billSkip: 0 },
      });
      requests.length = 0;
      let at = end;
      const skippedSlices = [];
      for (let i = 0; i < 6; i += 1) {
        const s = await service.runOnce(at);
        assert.equal(s.note, undefined, 'never given up');
        assert.ok(s.stock.requests <= 6, 'at most 6 requests a run');
        skippedSlices.push(...s.stock.skippedSlices);
        at = new Date(at.getTime() + 120_000);
        if (!(await service.status()).slicingUntil) break;
      }
      assert.equal(skippedSlices.length, 1, 'one slice skipped');
      const [a, b] = skippedSlices[0].split('/').map((x) => new Date(x));
      assert.ok(b - a <= 60_000 && a <= batchAt && batchAt < b, 'only the minute around the batch');
      const st = await service.status();
      assert.equal(st.untrusted, null);
      assert.equal(st.slicingUntil, null, 'slices caught up with the window');
      assert.equal(st.skippedTo, b.toISOString());
      const stock = requests.filter((r) => r.includes('/ProductStore_detail'));
      assert.ok(stock.some((r) => r.includes('$top=1&$skip=1000')), 'a slice is first asked whether it holds more than the cap');
      assert.ok(stock.length < 25, `few requests for the whole batch (${stock.length})`);
      // the plain window after the slices starts after the skipped minute, not 5 minutes before the end
      requests.length = 0;
      await service.runOnce(at);
      const f = new URL(requests.find((r) => r.includes('/ProductStore_detail')), 'http://x').searchParams.get('$filter');
      assert.ok(f.startsWith(`_ModificationTimestamp ge ${lit(b)} `), f);
      const row = await db.branchInventory.findUnique({ where: { branchId_skuId: { branchId: b1.id, skuId: s1.id } } });
      assert.notEqual(row.erpDelta, null, 'the delta is still computed');
      batchAt = null;
      ({ stockRows, billRows } = keep);
      service.sliceCap = delta.SLICE_CAP;
    });

    await t.test('a mass re-stamp of bill lines stops the delta until the next snapshot, which starts it again', async () => {
      service.backlogCap = 1000;
      fullPages = 'bill';
      const s = await service.runOnce(new Date(now.getTime() + 2 * 3600_000));
      assert.match(s.note, /POS_front_sale_detail: เกิน 1000 แถว/);
      const row = await db.branchInventory.findUnique({ where: { branchId_skuId: { branchId: b1.id, skuId: s1.id } } });
      assert.equal(row.erpDelta, null, 'not used any more');
      assert.ok((await service.status()).untrusted);
      fullPages = null;
      const next = new Date(applied.getTime() + 3 * 3600_000);
      service.snapshotReader = async () => next;
      for (const [b, s] of [[b1.id, s1.id], [b2.id, s1.id], [b1.id, s2.id], [b2.id, s2.id]])
        await db.branchInventory.update({ where: { branchId_skuId: { branchId: b, skuId: s } }, data: { erpAsOf: next } });
      requests.length = 0;
      const again = await service.runOnce(new Date(next.getTime() + 600_000));
      assert.equal(again.note, undefined);
      assert.equal((await service.status()).untrusted, null);
      assert.ok(new URL(requests[0], 'http://x').searchParams.get('$filter').includes(`ge ${lit(new Date(next.getTime() - 30 * 60_000))}`));
    });
  } finally {
    await db.erpStockDeltaState.deleteMany({});
    await db.erpStockUnit.deleteMany({ where: { sn: { startsWith: tag } } });
    await db.branchInventory.deleteMany({ where: { branchId: { in: created.branches } } });
    if (created.product) {
      await db.productSku.deleteMany({ where: { id: { in: created.skus } } });
      await db.productModel.deleteMany({ where: { productId: created.product } });
      await db.product.delete({ where: { id: created.product } });
    }
    await db.branch.deleteMany({ where: { id: { in: created.branches } } });
    await db.$disconnect();
    server.close();
  }
});
