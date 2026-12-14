import assert from 'node:assert/strict';
import { test } from 'node:test';
import { referenceNotes } from '../src/utils/referenceNotes.ts';

test('nothing noted gives no lines', () => {
  assert.deepEqual(referenceNotes(undefined), []);
  assert.deepEqual(
    referenceNotes({
      paidAmount: 0,
      ontop: ['AIS'],
      ontopDetails: [{ name: 'AIS', amount: 0, tradeInRef: ' ' }],
      points: ['The 1'],
      burnPoints: [],
      pointDetails: [{ card: 'The 1', memberNo: '', burned: null }],
    }),
    [],
  );
});

test('D206: one line per On top and per points card, in the order picked', () => {
  const lines = referenceNotes({
    paidAmount: 45900,
    ontop: ['CATH', 'U Trade'],
    ontopDetails: [
      { name: 'CATH', amount: 2000, tradeInRef: null },
      { name: 'U Trade', amount: 5000, tradeInRef: ' UTEC-123 ' },
    ],
    points: ['MCard', 'The 1'],
    burnPoints: ['The 1'],
    pointDetails: [
      { card: 'MCard', memberNo: '0812345678', burned: 50 },
      { card: 'The 1', memberNo: '0899999999', burned: 1200 },
    ],
  });
  assert.deepEqual(lines, [
    { label: 'ยอดชำระ', value: '45,900 บาท' },
    { label: 'On top CATH', value: '2,000 บาท' },
    { label: 'On top U Trade', value: '5,000 บาท · Trade-in UTEC-123' },
    // MCard only earns: the points used are not shown for it
    { label: 'MCard', value: 'สมาชิก 0812345678' },
    { label: 'The 1', value: 'สมาชิก 0899999999 · ใช้ 1,200 แต้ม' },
  ]);
});

test('D206: a note for an On top or card no longer picked is left out', () => {
  const lines = referenceNotes({
    ontop: [],
    ontopDetails: [{ name: 'AIS', amount: 100, tradeInRef: null }],
    points: [],
    burnPoints: [],
    pointDetails: [{ card: 'UJOY', memberNo: '1', burned: 1 }],
  });
  assert.deepEqual(lines, []);
});
