import assert from 'node:assert/strict';
import { test } from 'node:test';

const { orderView } = await import('../dist/sessions/order-view.js');

const order = {
  reference: 'SES-X',
  queueLetter: null,
  queueNo: 4,
  state: 'SENT_TO_CASHIER',
  phone: null,
  staffId: 's',
  productSelectionConfirmedAt: null,
  items: [],
  accessories: [],
  payments: [],
  ontop: [],
  points: [],
  burnPoints: [],
  posBillNo: null,
};

test('SES-55: the cashier sees what staff noted (references as text, points as a number)', () => {
  const view = orderView(
    { ...order, tradeInRef: 'UT-001', memberNo: '0812345678', burnedPoints: 200 },
    new Map(),
  );
  assert.equal(view.tradeInRef, 'UT-001');
  assert.equal(view.memberNo, '0812345678');
  assert.equal(view.burnedPoints, 200);
});

test('SES-55: an order without them says null, not zero', () => {
  const view = orderView(order, new Map());
  assert.equal(view.tradeInRef, null);
  assert.equal(view.memberNo, null);
  assert.equal(view.burnedPoints, null);
});
