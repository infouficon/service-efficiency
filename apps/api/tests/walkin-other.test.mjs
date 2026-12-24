import assert from 'node:assert/strict';
import { test } from 'node:test';

const { SessionsService } = await import('../dist/sessions/sessions.service.js');
const { CreateSessionDto } = await import('../dist/sessions/dto.js');
const { validate } = await import('class-validator');
const { plainToInstance } = await import('class-transformer');

const staff = { staffId: 'S1', roles: ['STAFF'], branchId: 'b1' };

function service() {
  const created = [];
  const tx = {
    customerSession: {
      findUnique: async () => null,
      create: async ({ data }) => {
        created.push(data);
        return { id: 's1', ...data };
      },
    },
    productSku: { findFirst: async () => null },
  };
  const prisma = {
    branch: { findFirst: async () => ({ id: 'b1', active: true }) },
    $transaction: async (cb) => cb(tx),
  };
  const queue = { nextNumber: async () => 1 };
  return { svc: new SessionsService(prisma, queue, {}, {}), created };
}

const created = (c) => c[0].events.create.find((e) => e.eventType === 'SESSION_CREATED').metadata;

test('D226: "อื่นๆ" without detail keeps only the word', async () => {
  const { svc, created: rows } = service();
  await svc.createWalkIn(staff, { interestedOther: true });
  assert.equal(rows[0].accessories, undefined);
  assert.equal(rows[0].items, undefined);
  assert.deepEqual(created(rows).interestedProducts, ['อื่นๆ']);
  assert.equal(created(rows).interestedOther, true);
});

test('D226: "อื่นๆ" with accessory detail also saves the accessories', async () => {
  const { svc, created: rows } = service();
  await svc.createWalkIn(staff, {
    interestedOther: true,
    accessories: [{ accessoryName: ' AirTag Case ', quantity: 2 }],
  });
  assert.deepEqual(rows[0].accessories.create, [{ accessoryName: 'AirTag Case', quantity: 2 }]);
  assert.deepEqual(created(rows).interestedOtherAccessories, ['AirTag Case × 2']);
});

test('D226: accessories sent without the "อื่นๆ" tile are ignored; no tile, no change', async () => {
  const { svc, created: rows } = service();
  await svc.createWalkIn(staff, { accessories: [{ accessoryName: 'X', quantity: 1 }] });
  assert.equal(rows[0].accessories, undefined);
  assert.equal(created(rows).interestedOther, undefined);
});

test('D226: the DTO rejects a zero or negative quantity', async () => {
  const bad = plainToInstance(CreateSessionDto, { interestedOther: true, accessories: [{ accessoryName: 'X', quantity: 0 }] });
  assert.ok((await validate(bad)).length > 0);
  const ok = plainToInstance(CreateSessionDto, { interestedOther: true, accessories: [{ accessoryName: 'X', quantity: 1 }] });
  assert.equal((await validate(ok)).length, 0);
});
