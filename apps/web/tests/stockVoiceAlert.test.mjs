import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stockAlertPhrase } from '../src/utils/stockVoiceAlert.ts';

test('nothing waiting says nothing', () => {
  assert.equal(stockAlertPhrase([]), null);
});

test('one order is named, spelled out', () => {
  assert.equal(stockAlertPhrase([{ queue: 'A012' }]), 'ออเดอร์ A 0 1 2 โปรดรับงาน');
});

test('several orders are counted', () => {
  assert.equal(stockAlertPhrase([{ queue: 'A012' }, { queue: 'B003' }]), 'มี 2 ออเดอร์รอรับงาน');
});
