import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asksPreInterestFirst } from '../src/features/preinterest/flow.ts';
import { cancelReasons, OUT_OF_STOCK_REASON } from '../src/constants/options.ts';

test('D225: only the "no stock" cancel reason asks for the pre-interested form before the survey', () => {
  assert.equal(asksPreInterestFirst(OUT_OF_STOCK_REASON), true);
  for (const other of cancelReasons.filter((r) => r !== OUT_OF_STOCK_REASON)) assert.equal(asksPreInterestFirst(other), false, other);
  assert.equal(asksPreInterestFirst(undefined), false);
  assert.equal(asksPreInterestFirst(''), false);
});

test('D225: the reason is one of the cancel reasons staff can pick (the server knows it by the same text)', () => {
  assert.ok(cancelReasons.includes(OUT_OF_STOCK_REASON));
});

test('D227: the tabs count and filter the same rows, "ทั้งหมด" first', async () => {
  const { countByFilter, filterRows, statusFilters } = await import('../src/features/preinterest/flow.ts');
  const rows = [{ status: 'WAITING' }, { status: 'WAITING' }, { status: 'CONTACTED' }, { status: 'CLOSED' }];
  assert.deepEqual(statusFilters, ['ALL', 'WAITING', 'CONTACTED', 'CLOSED']);
  assert.deepEqual(countByFilter(rows), { ALL: 4, WAITING: 2, CONTACTED: 1, CLOSED: 1 });
  assert.equal(filterRows(rows, 'WAITING').length, 2);
  assert.equal(filterRows(rows, 'ALL').length, 4);
  assert.deepEqual(countByFilter([]), { ALL: 0, WAITING: 0, CONTACTED: 0, CLOSED: 0 });
});
