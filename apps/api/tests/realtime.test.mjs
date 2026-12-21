import assert from 'node:assert/strict';
import { test } from 'node:test';
import { of } from 'rxjs';

const { RealtimeService } = await import('../dist/realtime/realtime.service.js');
const { ChangeInterceptor } = await import('../dist/realtime/change.interceptor.js');

const run = (interceptor, method) => {
  const ctx = { getType: () => 'http', switchToHttp: () => ({ getRequest: () => ({ method }) }) };
  return new Promise((resolve) => interceptor.intercept(ctx, { handle: () => of('ok') }).subscribe({ complete: resolve }));
};

test('SES-60: a successful write wakes the open pages, a read does not', async () => {
  const realtime = new RealtimeService();
  let woken = 0;
  realtime.changes.subscribe(() => woken++);
  const interceptor = new ChangeInterceptor(realtime);
  await run(interceptor, 'GET');
  assert.equal(woken, 0);
  await run(interceptor, 'POST');
  await run(interceptor, 'PUT');
  await run(interceptor, 'DELETE');
  assert.equal(woken, 3);
});

test('SES-60: a write that failed wakes nobody', async () => {
  const realtime = new RealtimeService();
  let woken = 0;
  realtime.changes.subscribe(() => woken++);
  const { throwError } = await import('rxjs');
  const ctx = { getType: () => 'http', switchToHttp: () => ({ getRequest: () => ({ method: 'POST' }) }) };
  await new Promise((resolve) =>
    new ChangeInterceptor(realtime).intercept(ctx, { handle: () => throwError(() => new Error('x')) }).subscribe({ error: resolve }),
  );
  assert.equal(woken, 0);
});

test('SES-60: the event stream needs a login, then says "changed" the moment a write happens', async () => {
  const { Module } = await import('@nestjs/common');
  const { NestFactory } = await import('@nestjs/core');
  const { RealtimeController } = await import('../dist/realtime/realtime.controller.js');
  const { AccountsService } = await import('../dist/accounts/accounts.service.js');
  let loggedIn = false;
  const { UnauthorizedException } = await import('@nestjs/common');
  class Host {}
  Module({
    controllers: [RealtimeController],
    providers: [
      RealtimeService,
      {
        provide: AccountsService,
        useValue: {
          authenticate: async () => {
            if (!loggedIn) throw new UnauthorizedException();
          },
        },
      },
    ],
  })(Host);
  const app = await NestFactory.create(Host, { logger: false, abortOnError: false });
  await app.listen(0);
  const url = `${await app.getUrl()}/realtime/events`.replace('[::1]', 'localhost');
  try {
    assert.equal((await fetch(url)).status, 401);
    loggedIn = true;
    const controller = new AbortController();
    const res = await fetch(url, { signal: controller.signal });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/event-stream/);
    assert.equal(res.headers.get('x-accel-buffering'), 'no');
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    const until = async (needle) => {
      while (!text.includes(needle)) text += decoder.decode((await reader.read()).value);
    };
    await until('retry:');
    app.get(RealtimeService).emitChange();
    await until('event: changed');
    controller.abort();
  } finally {
    await app.close();
  }
});
