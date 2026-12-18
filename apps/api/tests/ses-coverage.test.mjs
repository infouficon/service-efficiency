// D214: SES sessions against the real bills (warroom mart.bill_clean), per branch and per day.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import dotenv from 'dotenv';
import { startApi, seedWorld, cleanup } from './support.mjs';

dotenv.config({ path: '.env.test', override: true });
const cov = await import('../dist/reports/coverage.js');
const { ReportsService } = await import('../dist/reports/reports.service.js');

const line = (bill, date, branch, category, extra = {}) => ({
  bill, date, branch, category, subcat: null, model: null, name: null, ...extra,
});

test('main device lines: the five Apple lines and the device accessories, not parts or accessories', () => {
  const yes = [
    { category: 'iPhone', subcat: 'iPhone 18 Pro Max' },
    { category: 'iPad', subcat: 'iPad Air WiFi' },
    { category: 'Watch', subcat: 'SE3 (2026) GPS' },
    { category: 'Mac' },
    { category: 'AirPods', subcat: 'Airpods 4' },
    { category: 'Apple Accy', subcat: 'Airpods Pro 3' },
    { category: 'Apple Accy', model: 'Apple TV' },
    { category: 'Apple Accy', model: 'AirTag' },
  ];
  const no = [
    { category: 'Apple Accy', subcat: 'Charging Device' },
    { category: 'Third Party Accy', subcat: 'iPhone Case' },
    { category: 'iPhone Spare Part', subcat: 'Battery' },
    { category: 'iPad Spare Part', subcat: 'Whole Unit' },
    { category: 'Service', subcat: 'Service' },
    { category: 'iPhone', name: 'Battery - iPhone 13' },
    { category: 'Apple Accy', model: 'AirTag Case' },
  ];
  for (const l of yes) assert.equal(cov.isMainDeviceLine(l), true, JSON.stringify(l));
  for (const l of no) assert.equal(cov.isMainDeviceLine(l), false, JSON.stringify(l));
});

test('coverage: bills, device bills, matched once, other-branch and missing bills, days before the start', () => {
  const report = cov.buildCoverage({
    from: '2026-12-10',
    to: '2026-12-12',
    branches: [
      { code: 'AA', name: 'A', startedOn: '2026-12-11' }, // started in the middle of the range
      { code: 'BB', name: 'B', startedOn: '2026-11-01' },
    ],
    lines: [
      line('AA-1', '2026-12-10', 'AA', 'iPhone'), // before AA started: not counted
      line('AA-2', '2026-12-11', 'AA', 'iPhone'),
      line('AA-2', '2026-12-11', 'AA', 'Third Party Accy'),
      line('AA-3', '2026-12-11', 'AA', 'Apple Accy'),
      line('AA-4', '2026-12-12', 'AA', 'Apple Accy'),
      line('HO-1', '2026-12-12', 'HO', 'iPhone'),
      line('BB-1', '2026-12-10', 'BB', 'Mac', { at: '2026-12-10 18:00:00' }),
      line('BB-2', '2026-12-12', 'BB', 'Service', { at: '2026-12-12 20:15:00' }),
    ],
    sessions: [
      { branch: 'AA', date: '2026-12-11', state: 'COMPLETED', outcome: null, posBillNo: 'AA-2' },
      { branch: 'AA', date: '2026-12-11', state: 'COMPLETED', outcome: null, posBillNo: 'AA-2' }, // same bill: counted once
      { branch: 'AA', date: '2026-12-12', state: 'COMPLETED', outcome: null, posBillNo: 'HO-1' }, // head office bill
      { branch: 'AA', date: '2026-12-12', state: 'COMPLETED', outcome: null, posBillNo: 'GONE-1' }, // cancelled since
      { branch: 'AA', date: '2026-12-12', state: 'SEARCHING', outcome: 'CUSTOMER_CANCELLED', posBillNo: null },
      { branch: 'AA', date: '2026-12-12', state: 'PRODUCT_SELECTION', outcome: null, posBillNo: null },
      { branch: 'AA', date: '2026-12-10', state: 'COMPLETED', outcome: null, posBillNo: 'AA-1' }, // before the start
      { branch: 'BB', date: '2026-12-10', state: 'COMPLETED', outcome: null, posBillNo: 'BB-1' },
    ],
  });
  const [a, b] = report.branches;
  assert.equal(a.countedFrom, '2026-12-11');
  assert.deepEqual(
    { bills: a.bills, deviceBills: a.deviceBills, sessions: a.sessions, bought: a.bought, cancelled: a.cancelled, open: a.open },
    { bills: 3, deviceBills: 1, sessions: 6, bought: 4, cancelled: 1, open: 1 },
  );
  assert.deepEqual(
    { withBill: a.withBill, matched: a.matched, matchedDevice: a.matchedDevice, elsewhere: a.matchedElsewhere, notFound: a.billNotFound },
    { withBill: 4, matched: 1, matchedDevice: 1, elsewhere: 1, notFound: 1 },
  );
  assert.equal(b.countedFrom, '2026-12-10');
  assert.deepEqual({ bills: b.bills, deviceBills: b.deviceBills, matched: b.matched }, { bills: 2, deviceBills: 1, matched: 1 });
  assert.equal(report.total.bills, 5);
  assert.equal(report.total.matched, 2);
  assert.deepEqual(report.days.map((d) => d.date), ['2026-12-10', '2026-12-11', '2026-12-12']);
  assert.deepEqual(report.days.map((d) => d.bills), [1, 2, 2]);
  assert.deepEqual(report.days.map((d) => d.matched), [1, 1, 0]);
  assert.equal(report.latestBillAt, '2026-12-12 20:15:00');
});

test('range: days, order and the 92-day limit', () => {
  assert.deepEqual(ReportsService.range('2026-12-01', '2026-12-01'), { from: '2026-12-01', to: '2026-12-01' });
  assert.throws(() => ReportsService.range('2026-12-02', '2026-12-01'));
  assert.throws(() => ReportsService.range('2026-12-01', undefined));
  assert.throws(() => ReportsService.range('1/12/2026', '2026-12-01'));
  assert.throws(() => ReportsService.range('2026-02-30', '2026-03-01'), 'not a calendar day');
  assert.throws(() => ReportsService.range('2026-09-01', '2026-12-31'));
  assert.deepEqual(cov.daysBetween('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});

const PG_URL = process.env.WARROOM_TEST_PG_URL ?? 'postgres://postgres@127.0.0.1:5498/warroom_stub';

test('GET /reports/ses-coverage: ADMIN, MANAGER own branch only, STAFF refused, warroom bills read', async (t) => {
  const stub = new pg.Client({ connectionString: PG_URL, connectionTimeoutMillis: 3000 });
  try {
    await stub.connect();
  } catch {
    t.skip('Postgres stub (warroom) not reachable, skipping');
    return;
  }
  const previous = process.env.WARROOM_DATABASE_URL;
  process.env.WARROOM_DATABASE_URL = PG_URL;
  const ctx = await startApi(t);
  if (!ctx) {
    await stub.end();
    return;
  }
  let world;
  try {
    world = await seedWorld(ctx);
    const { db, request } = ctx;
    const a = world.branches.a;
    const b = world.branches.b;
    // only ERP branches are reported
    await db.branch.update({ where: { id: a.id }, data: { erpBranchId: 900000 + Math.floor(Math.random() * 99999) } });
    await db.branch.update({ where: { id: b.id }, data: { erpBranchId: 800000 + Math.floor(Math.random() * 99999) } });
    const day = '2026-12-15';
    const at = new Date('2026-12-15T05:00:00Z'); // 12:00 Bangkok
    const session = (branchId, staffId, extra) =>
      db.customerSession.create({
        data: { reference: `${world.prefix}-${Math.random().toString(36).slice(2, 10)}`, branchId, staffId, customerWalkInAt: at, ...extra },
      });
    await session(a.id, world.staffIds.staff, { state: 'COMPLETED', posBillNo: `T${a.code}-1` });
    await session(a.id, world.staffIds.staff, { state: 'PRODUCT_SELECTION', outcome: 'CUSTOMER_CANCELLED' });
    await session(b.id, world.staffIds.staffB, { state: 'COMPLETED', posBillNo: `${b.code}-9` });

    await stub.query(`CREATE SCHEMA IF NOT EXISTS mart; DROP TABLE IF EXISTS mart.bill_clean;
      CREATE TABLE mart.bill_clean (inv_bill text, bill_date date, created_at timestamp, branch_sell_code text,
        store_category text, store_subcat text, store_model text, product_name text)`);
    await stub.query(
      `INSERT INTO mart.bill_clean VALUES
        ($1, '2026-12-15', '2026-12-15 12:30', $3, 'iPhone', 'iPhone 18 Pro', null, 'iPhone 18 Pro 256GB'),
        ($1, '2026-12-15', '2026-12-15 12:30', $3, 'Apple Accy', 'Charging Device', null, 'Adapter'),
        ($2, '2026-12-15', '2026-12-15 13:00', $3, 'Third Party Accy', 'iPhone Case', null, 'Case'),
        ($4, '2026-12-15', '2026-12-15 14:00', $5, 'Mac', null, null, 'MacBook Air'),
        ('ZZ-1', '2026-12-15', '2026-12-15 14:00', 'ZZ', 'iPhone', null, null, 'other branch, not asked')`,
      [`T${a.code}-1`, `${a.code}-2`, a.code, `${b.code}-9`, b.code],
    );

    const url = `/reports/ses-coverage?from=${day}&to=${day}`;
    const admin = await request(`${url}&branch=${a.code}`, 'GET', undefined, world.cookies.admin);
    assert.equal(admin.status, 200, JSON.stringify(admin.data));
    assert.equal(admin.data.billsError, null);
    const [row] = admin.data.branches;
    assert.equal(row.code, a.code);
    assert.deepEqual(
      { bills: row.bills, deviceBills: row.deviceBills, sessions: row.sessions, bought: row.bought, cancelled: row.cancelled, matched: row.matched, matchedDevice: row.matchedDevice },
      { bills: 2, deviceBills: 1, sessions: 2, bought: 1, cancelled: 1, matched: 1, matchedDevice: 1 },
    );

    // a MANAGER gets their own branch whatever they ask for, and is refused another one
    const mine = await request(url, 'GET', undefined, world.cookies.manager);
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.data.branches.map((x) => x.code), [a.code]);
    assert.equal((await request(`${url}&branch=${b.code}`, 'GET', undefined, world.cookies.manager)).status, 403);
    assert.equal((await request(url, 'GET', undefined, world.cookies.staff)).status, 403);
    assert.equal((await request(`/reports/ses-coverage?from=${day}`, 'GET', undefined, world.cookies.admin)).status, 400);

    // warroom down: the SES side still comes back, with the reason
    await stub.query('DROP TABLE mart.bill_clean');
    const down = await request(`/reports/ses-coverage?from=${day}&to=2026-12-16&branch=${b.code}`, 'GET', undefined, world.cookies.admin);
    assert.equal(down.status, 200);
    assert.match(down.data.billsError, /warroom/);
    assert.equal(down.data.branches[0].sessions, 1);
    assert.equal(down.data.branches[0].bills, 0);
  } finally {
    await cleanup(ctx, world);
    await stub.end();
    if (previous === undefined) delete process.env.WARROOM_DATABASE_URL;
    else process.env.WARROOM_DATABASE_URL = previous;
  }
});
