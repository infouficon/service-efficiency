import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { Subject } from 'rxjs';

/** The browser re-connects (and so signs in again) at least this often, so a stream never outlives a login for long. */
export const STREAM_MAX_MS = 10 * 60_000;
/** Below the 60 s read timeout of the proxies in front, so an idle stream is never cut. */
export const STREAM_PING_MS = 15_000;

/**
 * SES-60: tells every open browser "something changed, ask again" the moment a write succeeds, so the shop floor, stock and
 * history pages need no waiting for the next poll. It carries no data on purpose: each browser then refetches its own scope with
 * its own login, so nobody learns anything about another branch from the stream. In-process: with more than one API instance a
 * write on one would not reach the browsers of another (the pages' slow safety poll still catches those).
 */
@Injectable()
export class RealtimeService {
  private readonly subject = new Subject<void>();
  readonly changes = this.subject.asObservable();

  emitChange(): void {
    this.subject.next();
  }

  /** Turns `res` into a server-sent-events line: `event: changed` after any write, `: ping` comments to keep it open. */
  stream(res: Response): void {
    res.status(200).set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // nginx: do not hold the events back in a buffer
    });
    res.flushHeaders();
    res.write('retry: 1000\n\n');
    const sub = this.changes.subscribe(() => res.write('event: changed\ndata: {}\n\n'));
    const ping = setInterval(() => res.write(': ping\n\n'), STREAM_PING_MS);
    const stop = setTimeout(() => res.end(), STREAM_MAX_MS);
    res.on('close', () => {
      sub.unsubscribe();
      clearInterval(ping);
      clearTimeout(stop);
    });
  }
}
