// D213: checking a session does not queue behind the AccountLock, and "last seen" is written once a minute.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import dotenv from 'dotenv';
import { startApi, seedWorld, cleanup } from './support.mjs';

dotenv.config({ path: '.env.test', override: true });
const { tokenHash } = await import('../dist/accounts/password.js');

test('a request with a valid session is not held by the AccountLock', async (t) => {
  const ctx = await startApi(t);
  if (!ctx) return;
  let world;
  try {
    world = await seedWorld(ctx);
    const { db, request } = ctx;

    // Another transaction (an account change, the ERP import) holds the lock for the whole test.
    let release;
    const held = new Promise((resolve) => (release = resolve));
    let locked;
    const ready = new Promise((resolve) => (locked = resolve));
    const holder = db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM AccountLock WHERE id = 1 FOR UPDATE`;
        locked();
        await held;
      },
      { timeout: 20_000 },
    );
    await ready;
    try {
      const started = Date.now();
      const me = await request('/auth/me', 'GET', undefined, world.cookies.staff);
      assert.equal(me.status, 200);
      assert.ok(Date.now() - started < 3000, `waited ${Date.now() - started} ms behind the lock`);
    } finally {
      release();
      await holder;
    }

    // "last seen" is not rewritten by every request within a minute, and is once the minute has passed.
    const token = world.cookies.staff.split('=')[1];
    const hash = tokenHash(token);
    const fresh = new Date(Date.now() - 5_000);
    await db.loginSession.update({ where: { tokenHash: hash }, data: { lastSeenAt: fresh } });
    assert.equal((await request('/auth/me', 'GET', undefined, world.cookies.staff)).status, 200);
    const same = await db.loginSession.findUniqueOrThrow({ where: { tokenHash: hash } });
    assert.equal(same.lastSeenAt.getTime(), fresh.getTime(), 'a 5 s old "last seen" is left alone');

    const stale = new Date(Date.now() - 5 * 60_000);
    await db.loginSession.update({ where: { tokenHash: hash }, data: { lastSeenAt: stale } });
    assert.equal((await request('/auth/me', 'GET', undefined, world.cookies.staff)).status, 200);
    const touched = await db.loginSession.findUniqueOrThrow({ where: { tokenHash: hash } });
    assert.ok(touched.lastSeenAt.getTime() > stale.getTime() + 60_000, 'a 5 min old "last seen" is moved on');

    // A dead session is still refused without the lock.
    await db.loginSession.delete({ where: { tokenHash: hash } });
    assert.equal((await request('/auth/me', 'GET', undefined, world.cookies.staff)).status, 401);
  } finally {
    await cleanup(ctx, world);
  }
});
