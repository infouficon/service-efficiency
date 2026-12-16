// D211: the colour list of Admin → จัดการสีสินค้า drops ERP codes that are not colours and merges names written in capitals.
import assert from 'node:assert/strict';
import test from 'node:test';

const cs = await import('../dist/colors/colors.service.js');

test('D211: ERP codes, chips and cables are not colours', () => {
  for (const s of ['ITS', 'Regular', 'M5', 'M5 Pro/M5 Max', 'BL', 'C to USB', 'USB C', 'ROR', 'ZML', 'Pin TO VGA'])
    assert.equal(cs.isNonColor(cs.normalizeColorName(s)), true, s);
  for (const s of ['Sienna', 'Midnight', 'Space Grey', 'Red', 'Natural Titanium', 'Chambray Blue', 'Mulberry'])
    assert.equal(cs.isNonColor(cs.normalizeColorName(s)), false, s);
});

test('D211: names in capitals, release periods and channel codes normalise to one colour', () => {
  assert.equal(cs.normalizeColorName('RED'), 'Red');
  assert.equal(cs.normalizeColorName('BLUE'), 'Blue');
  assert.equal(cs.normalizeColorName('Blue (Early 2026)'), 'Blue');
  assert.equal(cs.normalizeColorName('Citrus Eng'), 'Citrus');
  assert.equal(cs.normalizeColorName('Smart Case Yellow ITS'), 'Smart Case Yellow');
  assert.equal(cs.normalizeColorName('Space Black'), 'Space Black', 'mixed case stays');
});
