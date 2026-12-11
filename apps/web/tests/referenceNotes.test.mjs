import assert from 'node:assert/strict';
import { test } from 'node:test';
import { referenceNotes } from '../src/utils/referenceNotes.ts';

test('nothing noted gives no lines', () => {
  assert.deepEqual(referenceNotes(undefined), []);
  assert.deepEqual(referenceNotes({ tradeInRef: ' ', memberNo: '', burnedPoints: 0 }), []);
});

test('each note becomes a labelled line, in a fixed order', () => {
  const lines = referenceNotes({ tradeInRef: ' UT-001 ', memberNo: '0812345678', burnedPoints: 1200 });
  assert.deepEqual(
    lines.map((l) => l.label),
    ['เลขอ้างอิง Trade-in', 'เบอร์สมาชิก', 'แต้มที่ใช้'],
  );
  assert.equal(lines[0].value, 'UT-001');
  assert.equal(lines[1].value, '0812345678');
});

test('D205: the amounts show in baht, an empty or zero amount is left out', () => {
  const lines = referenceNotes({ paidAmount: 39900.5, ontopAmount: 0 });
  assert.deepEqual(lines, [{ label: 'ยอดชำระ', value: '39,900.5 บาท' }]);
});
