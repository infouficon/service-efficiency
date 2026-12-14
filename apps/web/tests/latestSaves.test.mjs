import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLatestSaves } from '../src/utils/latestSaves.ts';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A fake server: records what it received, answers each save after its own delay. */
function fakeServer(delays) {
  const received = [];
  let i = 0;
  const save = (value) => () => {
    received.push(value);
    const ms = delays[i++] ?? 0;
    return wait(ms).then(() => value);
  };
  return { received, save };
}

test('typing quickly sends one save, with the last value', async () => {
  const saves = createLatestSaves(20);
  const server = fakeServer([]);
  const shown = [];
  for (const v of ['4', '49', '490', '4900']) saves.edit('s1', server.save(v), (r) => shown.push(r));
  await wait(40);
  await saves.flush('s1');
  assert.deepEqual(server.received, ['4900']);
  assert.deepEqual(shown, ['4900']);
});

test('a slow older reply never puts back a value typed over, and the server gets the saves in order (4900 stays 4900)', async () => {
  const saves = createLatestSaves(5);
  const server = fakeServer([60, 0]); // the first save answers late
  const shown = [];
  saves.edit('s1', server.save('49'), (r) => shown.push(r));
  await wait(15); // typing paused: '49' is sent and is still waiting for its reply
  saves.edit('s1', server.save('4900'), (r) => shown.push(r));
  await wait(15);
  assert.deepEqual(server.received, ['49'], 'the newer save waits for the one already sent');
  await saves.flush('s1');
  assert.deepEqual(server.received, ['49', '4900']);
  assert.deepEqual(shown, ['4900'], "the old reply ('49') is not shown");
});

test('flush sends a waiting save at once (a step pressed right after typing) and waits for its reply', async () => {
  const saves = createLatestSaves(10_000);
  const server = fakeServer([10]);
  const shown = [];
  saves.edit('s1', server.save('THuf2601728'), (r) => shown.push(r));
  await saves.flush('s1');
  assert.deepEqual(server.received, ['THuf2601728']);
  assert.deepEqual(shown, ['THuf2601728']);
});

test('a failed save does not block the next one; other orders are separate', async () => {
  const saves = createLatestSaves(5);
  const shown = [];
  saves.edit('s1', () => Promise.reject(new Error('offline')), (r) => shown.push(r));
  await saves.flush('s1');
  saves.edit('s1', () => Promise.resolve('again'), (r) => shown.push(r));
  saves.edit('s2', () => Promise.resolve('other order'), (r) => shown.push(r));
  await Promise.all([saves.flush('s1'), saves.flush('s2')]);
  assert.deepEqual(shown.sort(), ['again', 'other order']);
  await saves.flush('unknown');
});
