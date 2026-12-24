import assert from 'node:assert/strict';
import { test } from 'node:test';

const { PreInterestService, OUT_OF_STOCK_REASON } = await import('../dist/pre-interest/pre-interest.service.js');
const { CreatePreInterestDto } = await import('../dist/pre-interest/dto.js');
const { validate } = await import('class-validator');
const { plainToInstance } = await import('class-transformer');

const staff = { staffId: 'S1', roles: ['STAFF'], branchId: 'b1' };
const otherStaff = { staffId: 'S2', roles: ['STAFF'], branchId: 'b2' };
const stock = { staffId: 'K1', roles: ['STOCK'], branchId: 'b1' };
const manager = { staffId: 'M1', roles: ['MANAGER'], branchId: null };

function fake(sessions) {
  const rows = [];
  const withRel = (r) => ({ ...r, branch: { code: 'B1', name: 'Branch 1' }, session: { reference: 'SES-1' } });
  const prisma = {
    rows,
    customerSession: {
      findFirst: async ({ where }) => sessions.find((s) => where.OR.some((o) => o.id === s.id || o.reference === s.reference)) ?? null,
    },
    preInterest: {
      findUnique: async ({ where }) => {
        const r = rows.find((x) => (where.sessionId ? x.sessionId === where.sessionId : x.id === where.id));
        return r ? withRel(r) : null;
      },
      create: async ({ data }) => {
        const r = { id: `p${rows.length + 1}`, status: 'WAITING', createdAt: new Date(), statusBy: null, statusAt: null, ...data };
        rows.push(r);
        return withRel(r);
      },
      findMany: async ({ where }) =>
        rows.filter((r) => (!where.branchId || r.branchId === where.branchId) && (!where.status || r.status === where.status)).map(withRel),
      update: async ({ where, data }) => {
        const r = rows.find((x) => x.id === where.id);
        Object.assign(r, data);
        return withRel(r);
      },
    },
  };
  return { service: new PreInterestService(prisma), prisma };
}

const item = { sku: { sku: 'MG8P4ZP/A', name: 'iPhone 17 Pro 1TB' } };
const oos = { id: 's1', reference: 'SES-1', branchId: 'b1', outcome: 'OUT_OF_STOCK', reason: 'OUT_OF_STOCK', items: [item] };
const dto = { firstName: ' Somchai ', lastName: 'Jaidee', phone: '0802497546', email: 'a@b.co', note: 'สี Silver', consent: true };

test('D224: staff of the branch records it; items come from the session, time from the server', async () => {
  const { service, prisma } = fake([oos]);
  const before = Date.now();
  const out = await service.create(staff, 's1', dto);
  assert.equal(out.firstName, 'Somchai');
  assert.deepEqual(out.items, [{ sku: 'MG8P4ZP/A', name: 'iPhone 17 Pro 1TB' }]);
  assert.equal(out.status, 'WAITING');
  assert.equal(prisma.rows[0].createdBy, 'S1');
  assert.ok(prisma.rows[0].consentAt.getTime() >= before);
  await assert.rejects(service.create(staff, 's1', dto), /บันทึกลูกค้ารอสินค้าไว้แล้ว/);
});

test('D224: only an order that ended for lack of stock, in the staff\'s branch, by STAFF', async () => {
  const cancelled = { ...oos, id: 's2', reference: 'SES-2', outcome: 'CUSTOMER_CANCELLED', reason: OUT_OF_STOCK_REASON };
  const priceCancel = { ...oos, id: 's3', reference: 'SES-3', outcome: 'CUSTOMER_CANCELLED', reason: 'ราคา' };
  const open = { ...oos, id: 's4', reference: 'SES-4', outcome: null, reason: null };
  const { service } = fake([oos, cancelled, priceCancel, open]);
  assert.equal((await service.create(staff, 's2', dto)).sessionId, 's2');
  await assert.rejects(service.create(staff, 's3', dto), /ไม่มีสินค้า/);
  await assert.rejects(service.create(staff, 's4', dto), /ไม่มีสินค้า/);
  await assert.rejects(service.create(otherStaff, 's1', dto), /another branch/);
  await assert.rejects(service.create(stock, 's1', dto), /STAFF/);
  await assert.rejects(service.create(staff, 's1', { ...dto, phone: '123' }), /เบอร์โทร/);
  assert.equal((await service.forSession(staff, 's3')).eligible, false);
  assert.equal((await service.forSession(staff, 's1')).eligible, true);
});

test('D224: the list is the branch\'s for STAFF, everyone\'s for MANAGER, nobody\'s for STOCK; status is stamped by the server', async () => {
  const { service, prisma } = fake([oos]);
  await service.create(staff, 's1', dto);
  prisma.rows.push({ ...prisma.rows[0], id: 'p9', sessionId: 'sx', branchId: 'b2' });
  assert.equal((await service.list(staff)).length, 1);
  assert.equal((await service.list(manager)).length, 2);
  assert.equal((await service.list(manager, 'CLOSED')).length, 0);
  await assert.rejects(service.list(stock), /Access restricted/);
  const done = await service.setStatus(staff, 'p1', 'CONTACTED');
  assert.equal(done.status, 'CONTACTED');
  assert.equal(done.statusBy, 'S1');
  assert.ok(done.statusAt instanceof Date);
  await assert.rejects(service.setStatus(staff, 'p9', 'CLOSED'), /another branch/);
  assert.equal((await service.setStatus(manager, 'p9', 'CLOSED')).status, 'CLOSED');
});

test('D224: consent has to be true, the e-mail has to be an e-mail', async () => {
  const check = async (body) => (await validate(plainToInstance(CreatePreInterestDto, body))).map((e) => e.property);
  assert.deepEqual(await check(dto), []);
  assert.deepEqual(await check({ ...dto, consent: false }), ['consent']);
  assert.deepEqual(await check({ ...dto, email: 'nope' }), ['email']);
  const { email: _email, ...noEmail } = dto;
  assert.deepEqual(await check(noEmail), []);
  assert.deepEqual(await check({ ...dto, firstName: '' }), ['firstName']);
});
