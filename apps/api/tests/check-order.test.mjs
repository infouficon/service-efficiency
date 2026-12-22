// D217: when the customer signed FileMaker's goods-receipt form (POS_front_sale.checkorderTS), read for SES's own bills.
import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.test', override: true });

const co = await import('../dist/reports/check-order.service.js');
const usage = await import('../dist/reports/usage.js');
const { PrismaService } = await import('../dist/prisma/prisma.service.js');

// ---------------------------------------------------------------------------
// Pure rules
// ---------------------------------------------------------------------------
test('query: literal $ options, %20 spaces, indexed filters only, modification filter only when given', () => {
  const created = new Date('2026-12-22T03:00:00Z'); // 10:00 Bangkok
  const q = co.checkOrderQuery(created, null, 0);
  assert.equal(q, '$filter=_CreationTimestamp%20ge%202026-12-22T10:00:00Z&$select=bill_disp,checkorderStatus,checkorderTS&$top=500');
  const q2 = co.checkOrderQuery(created, new Date('2026-12-22T08:00:00Z'), 500);
  assert.ok(q2.includes('%20and%20_ModificationTimestamp%20ge%202026-12-22T15:00:00Z&'));
  assert.ok(q2.endsWith('&$top=500&$skip=500'));
  assert.ok(!q2.includes('%24') && !q2.includes('+'));
});

test('signed times: only complete forms with a time, bill numbers trimmed, Bangkok wall time read as such', () => {
  const m = co.signedTimes([
    { bill_disp: ' TUS-1 ', checkorderStatus: 'complete', checkorderTS: '2026-12-22T14:30:00Z' },
    { bill_disp: 'TUS-2', checkorderStatus: '', checkorderTS: '2026-12-22T14:30:00Z' },
    { bill_disp: 'TUS-3', checkorderStatus: 'complete', checkorderTS: '' },
    { bill_disp: '', checkorderStatus: 'complete', checkorderTS: '2026-12-22T14:30:00Z' },
  ]);
  assert.deepEqual([...m.keys()], ['TUS-1']);
  assert.equal(m.get('TUS-1').toISOString(), '2026-12-22T07:30:00.000Z');
});

test('timing: bill -> signature step and the whole sale, late pick-ups counted apart', () => {
  const at = (m) => new Date(Date.UTC(2026, 11, 22, 3, 0) + m * 60_000);
  const s = (bill, signed) => ({
    branch: 'AA', date: '2026-12-22', state: 'COMPLETED', outcome: null, posBillNo: null, staff: '1', staffName: 'n',
    walkInAt: at(0), selectedAt: at(1), foundAt: at(2), billAt: at(bill), signedAt: signed === null ? null : at(signed),
  });
  const t = usage.timingOf([s(4, 14), s(2, 32), s(3, 3 + 200), s(5, null), { ...s(4, 3), signedAt: at(3) }]);
  assert.equal(t.timed, 5);
  assert.equal(t.signed, 3, 'the one signed 200 minutes later is a pick-up');
  assert.equal(t.signedLate, 1);
  assert.equal(t.steps.handover, 13.3, '(10 + 30 + 0) / 3: a signature just before the bill counts as 0');
  assert.deepEqual(t.endToEnd, { avgMin: 16.7, medianMin: 14, p90Min: 32 });
  // a session from before D217 (no signedAt at all) is simply not signed
  const old = usage.timingOf([{ ...s(4, null), signedAt: undefined }]);
  assert.deepEqual([old.signed, old.signedLate, old.steps.handover, old.endToEnd.medianMin], [0, 0, null, null]);
});

// ---------------------------------------------------------------------------
// The read against MySQL and a fake OData server
// ---------------------------------------------------------------------------
test('a run signs the waiting sessions FileMaker has a complete form for, then reads only what changed', async (t) => {
  const db = new PrismaService();
  try {
    await db.$connect();
  } catch {
    t.skip('test database not reachable');
    return;
  }
  const tag = randomUUID().slice(0, 6).toUpperCase();
  const lit = (d) => `${new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 19)}Z`;
  const requests = [];
  let headers = [];
  let failing = false;
  const server = http.createServer((req, res) => {
    requests.push(req.url);
    const url = new URL(req.url, 'http://x');
    assert.ok(!req.url.includes('%24'), 'option names keep a literal $');
    assert.ok(url.pathname.endsWith('/POS_front_sale'), url.pathname);
    if (failing) {
      res.statusCode = 500;
      res.end('{}');
      return;
    }
    const m = /^_CreationTimestamp ge (\S+Z)(?: and _ModificationTimestamp ge (\S+Z))?$/.exec(url.searchParams.get('$filter'));
    assert.ok(m, url.searchParams.get('$filter'));
    const top = Number(url.searchParams.get('$top'));
    const skip = Number(url.searchParams.get('$skip') ?? 0);
    const page = headers
      .filter((h) => h._CreationTimestamp >= m[1] && (!m[2] || h._ModificationTimestamp >= m[2]))
      .slice(skip, skip + top)
      .map(({ bill_disp, checkorderStatus, checkorderTS }) => ({ bill_disp, checkorderStatus, checkorderTS }));
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ value: page }));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = {
    ERP_ODATA_BASE_URL: `http://127.0.0.1:${server.address().port}/fmi/odata/v4/UFService`,
    ERP_ODATA_USER: 'u',
    ERP_ODATA_PASS: 'p',
    SERIAL_CHECK_QUIET: '',
  };
  const config = { get: (k) => env[k] };
  const service = new co.CheckOrderService(db, config);

  let branchId;
  const staffId = `CO${tag}`;
  try {
    await db.setting.deleteMany({ where: { name: 'checkOrderBackfill' } });
    // other tests' sessions in the shared database must not be waiting
    const branch = await db.branch.create({ data: { code: `CO-${tag}`, name: `CO ${tag}`, phone: '', active: true } });
    branchId = branch.id;
    await db.staff.create({ data: { staffId, passwordHash: 'x', branchId } });
    const day = new Date();
    day.setUTCHours(4, 0, 0, 0); // 11:00 Bangkok today: shop hours
    if (day > new Date()) day.setUTCDate(day.getUTCDate() - 1);
    const at = (m) => new Date(day.getTime() + m * 60_000);
    const session = (bill, walkIn, extra = {}) =>
      db.customerSession.create({
        data: {
          reference: `CO${tag}${Math.random().toString(36).slice(2, 8)}`,
          branchId, staffId, state: 'COMPLETED', posBillNo: bill, customerWalkInAt: at(walkIn), posBillOpenedAt: at(walkIn + 3), ...extra,
        },
      });
    const header = (bill, created, signed, o = {}) => ({
      bill_disp: bill,
      _CreationTimestamp: lit(at(created)),
      _ModificationTimestamp: lit(at(o.modified ?? signed ?? created)),
      checkorderStatus: signed === null ? '' : (o.status ?? 'complete'),
      checkorderTS: signed === null ? '' : lit(at(signed)),
    });
    const ok = await session(`${tag}-1`, 0);
    const early = await session(`${tag}-2`, 0);
    const notYet = await session(`${tag}-3`, 0);
    const done = await session(`${tag}-4`, 0, { checkOrderSignedAt: at(10) });
    const cancelled = await session(`${tag}-5`, 0, { state: 'PRODUCT_SELECTION' });
    const old = await session(`${tag}-6`, -5 * 24 * 60); // 5 days ago: only the back-fill reaches it
    headers = [
      header(`${tag}-1`, 3, 20),
      header(`${tag}-2`, 3, -30), // signed well before the bill: not this bill's
      header(`${tag}-3`, 3, null),
      header(`${tag}-4`, 3, 40),
      header(`${tag}-5`, 3, 20),
      header(`${tag}-6`, -5 * 24 * 60 + 3, -5 * 24 * 60 + 25),
    ];
    const signedAt = async (s) => (await db.customerSession.findUniqueOrThrow({ where: { id: s.id } })).checkOrderSignedAt;

    // 1. in shop hours: the last 24 hours, a full read (the first since start)
    const first = await service.runOnce(at(60));
    assert.equal(first.backfill, false);
    assert.equal(first.full, true);
    assert.ok(first.requests >= 1);
    assert.equal((await signedAt(ok)).toISOString(), at(20).toISOString());
    assert.equal(await signedAt(early), null);
    assert.equal(await signedAt(notYet), null);
    assert.equal((await signedAt(done)).toISOString(), at(10).toISOString(), 'a signature already kept is not replaced');
    assert.equal(await signedAt(cancelled), null, 'only bought sessions');
    assert.equal(await signedAt(old), null, 'older than 24 hours: not read in the day');
    // from the oldest waiting bill minus 30 minutes (another test's session in the shared database may be older still)
    const createdFrom = /_CreationTimestamp ge (\S+Z)/.exec(decodeURIComponent(requests.at(-1)))[1];
    assert.ok(createdFrom <= lit(at(-27)), createdFrom);

    // 2. ten minutes later: only what FileMaker changed since the last read (overlapped by 5 minutes)
    headers.push(header(`${tag}-3`, 3, 65, { modified: 65 }));
    headers.splice(2, 1);
    const second = await service.runOnce(at(70));
    assert.equal(second.full, false);
    assert.ok(decodeURIComponent(requests.at(-1)).includes(` and _ModificationTimestamp ge ${lit(at(55))}`));
    assert.equal(second.signed, 1);
    assert.equal((await signedAt(notYet)).toISOString(), at(65).toISOString());

    // 3. FileMaker fails: the schedule pauses 10 minutes (on the clock it is given), no request in between
    env.CHECK_ORDER_MINUTES = '1';
    failing = true;
    await service.tick(at(81));
    const count = requests.length;
    failing = false;
    await service.tick(at(85));
    assert.equal(requests.length, count, 'paused');
    await service.tick(at(92));
    assert.ok(requests.length > count, 'asks again after the pause');
    delete env.CHECK_ORDER_MINUTES;

    // 4. after shop hours, once: the back-fill reaches 5 days back; the second night does not
    const night = new Date(Date.now() + 60_000);
    night.setUTCHours(16, 0, 0, 0); // 23:00 Bangkok
    const fill = await new co.CheckOrderService(db, config).runOnce(night);
    assert.equal(fill.backfill, true);
    assert.equal((await signedAt(old)).toISOString(), at(-5 * 24 * 60 + 25).toISOString());
    assert.match((await db.setting.findUnique({ where: { name: 'checkOrderBackfill' } })).value, /^done:/);
    assert.equal((await new co.CheckOrderService(db, config).runOnce(night)).backfill, false);
    // a claim another container holds right now is left alone; one left running by a process that died is taken again
    await db.setting.update({ where: { name: 'checkOrderBackfill' }, data: { value: 'running:other' } });
    assert.equal((await new co.CheckOrderService(db, config).runOnce(night)).backfill, false);
    await db.$executeRaw`UPDATE Setting SET updatedAt = UTC_TIMESTAMP(3) - INTERVAL 1 HOUR WHERE name = 'checkOrderBackfill'`;
    assert.equal((await new co.CheckOrderService(db, config).runOnce(night)).backfill, true);
    assert.match((await db.setting.findUnique({ where: { name: 'checkOrderBackfill' } })).value, /^done:/);
    // not in the half hour before opening (08:45 Bangkok)
    await db.setting.deleteMany({ where: { name: 'checkOrderBackfill' } });
    const beforeOpening = new Date(night);
    beforeOpening.setUTCHours(1, 45, 0, 0);
    assert.equal((await new co.CheckOrderService(db, config).runOnce(beforeOpening)).backfill, false);

    // 5. nothing waiting: no request at all (unless another test left a bought session of its own in the last 24 hours)
    await db.customerSession.updateMany({ where: { branchId, checkOrderSignedAt: null }, data: { state: 'PRODUCT_SELECTION' } });
    const before = requests.length;
    const idle = await service.runOnce(at(130));
    if (idle.waiting === 0) {
      assert.equal(idle.requests, 0);
      assert.equal(requests.length, before);
    }
  } finally {
    await db.setting.deleteMany({ where: { name: 'checkOrderBackfill' } });
    if (branchId) {
      await db.customerSession.deleteMany({ where: { branchId } });
      await db.staff.deleteMany({ where: { staffId } });
      await db.branch.deleteMany({ where: { id: branchId } });
    }
    server.close();
    await db.$disconnect();
  }
});
