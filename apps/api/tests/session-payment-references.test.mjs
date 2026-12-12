import assert from 'node:assert/strict';
import { test } from 'node:test';

const { orderView } = await import('../dist/sessions/order-view.js');
const { cleanOntopDetails, cleanPointDetails, referenceNote } = await import('../dist/sessions/reference-details.js');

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

test('D206: the cashier sees what staff noted, per On top and per points card, and as one line of Thai', () => {
  const view = orderView(
    {
      ...order,
      ontop: [{ name: 'CATH' }, { name: 'U Trade' }],
      points: [{ name: 'MCard' }, { name: 'The 1' }],
      burnPoints: [{ name: 'The 1' }],
      paidAmount: '45900.00',
      ontopDetails: [
        { name: 'CATH', amount: 2000, tradeInRef: null },
        { name: 'U Trade', amount: '5000', tradeInRef: ' UTEC-123 ' },
      ],
      pointDetails: [
        { card: 'MCard', memberNo: '0812345678', burned: 99 },
        { card: 'The 1', memberNo: '0899999999', burned: 500 },
      ],
    },
    new Map(),
  );
  assert.equal(view.paidAmount, 45900);
  assert.deepEqual(view.ontopDetails, [
    { name: 'CATH', amount: 2000, tradeInRef: null },
    { name: 'U Trade', amount: 5000, tradeInRef: 'UTEC-123' },
  ]);
  // MCard is only earned on: points burned there are not kept
  assert.deepEqual(view.pointDetails, [
    { card: 'MCard', memberNo: '0812345678', burned: null },
    { card: 'The 1', memberNo: '0899999999', burned: 500 },
  ]);
  assert.equal(
    view.referenceNote,
    'ยอดชำระ 45,900 · CATH 2,000 · U Trade 5,000 Trade-in UTEC-123 · MCard สมาชิก 0812345678 · The 1 สมาชิก 0899999999 ใช้ 500 แต้ม',
  );
});

test('D206: an order without notes says null / empty lists, not zero', () => {
  const view = orderView(order, new Map());
  assert.equal(view.paidAmount, null);
  assert.deepEqual(view.ontopDetails, []);
  assert.deepEqual(view.pointDetails, []);
  assert.equal(view.referenceNote, null);
});

test('D206: a note for an On top or card no longer picked goes with it; blanks and junk are dropped', () => {
  assert.deepEqual(
    cleanOntopDetails(
      [{ name: 'AIS', amount: 100 }, { name: 'CATH', amount: '', tradeInRef: ' ' }, null, 'x', { name: 'True', amount: -5 }],
      ['CATH', 'True'],
    ),
    [],
  );
  assert.deepEqual(cleanPointDetails([{ card: 'UJOY', memberNo: '1' }], ['The 1'], []), []);
  assert.deepEqual(cleanPointDetails('not a list', ['The 1'], []), []);
  assert.equal(referenceNote(null, [], []), '');
});

test('D206: amounts keep two decimals, points are whole', () => {
  assert.deepEqual(cleanOntopDetails([{ name: 'AIS', amount: 1234.567 }], ['AIS']), [
    { name: 'AIS', amount: 1234.57, tradeInRef: null },
  ]);
  assert.deepEqual(cleanPointDetails([{ card: 'UJOY', burned: 120.9 }], [], ['UJOY']), [
    { card: 'UJOY', memberNo: null, burned: 120 },
  ]);
});
