import test from 'node:test';
import assert from 'node:assert/strict';
import { maskDisplayPhone } from '../src/utils/phone.ts';

test('maskDisplayPhone masks Thai 10-digit mobile phone numbers with XXX in the middle (D202)', () => {
  assert.equal(maskDisplayPhone('0801237546'), '080-XXX-7546');
  assert.equal(maskDisplayPhone('080-123-7546'), '080-XXX-7546');
  assert.equal(maskDisplayPhone('+66801237546'), '080-XXX-7546');
  assert.equal(maskDisplayPhone(''), '');
  assert.equal(maskDisplayPhone(null), '');
});

