import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const DEFAULT_BASE_URL = 'https://uficon-nbp-v2-xuvbdxggia-as.a.run.app';
const TIMEOUT_MS = 8_000;
const CACHE_MAX = 300;

export class FloorAssistError extends Error {}

interface CacheEntry {
  at: number;
  value: unknown;
}

/**
 * D218: read-only client for the Floor Assist v2 API. The X-Sync-Token lives in this process only (never sent to the
 * browser, never logged). Answers are cached for a few minutes so a Step 3 that is opened and reopened costs one call.
 */
@Injectable()
export class FloorAssistClient {
  private readonly logger = new Logger(FloorAssistClient.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(private readonly config: ConfigService) {}

  get configured(): boolean {
    return Boolean(this.token());
  }

  private token(): string {
    return String(this.config.get('FLOOR_ASSIST_TOKEN') ?? '').trim();
  }

  private baseUrl(): string {
    const raw = String(this.config.get('FLOOR_ASSIST_BASE_URL') ?? '').trim();
    return (raw || DEFAULT_BASE_URL).replace(/\/+$/, '');
  }

  get<T>(
    path: string,
    query: Record<string, string | number | undefined> = {},
    ttlMs = 5 * 60_000,
  ): Promise<T> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
    const qs = params.toString();
    return this.call<T>('GET', qs ? `${path}?${qs}` : path, undefined, ttlMs);
  }

  /** Only for the POST endpoints that read (e.g. /api/opportunity); nothing here changes data in Floor Assist. */
  post<T>(path: string, body: unknown, ttlMs = 5 * 60_000): Promise<T> {
    return this.call<T>('POST', path, body, ttlMs);
  }

  private async call<T>(
    method: 'GET' | 'POST',
    pathAndQuery: string,
    body: unknown,
    ttlMs: number,
  ): Promise<T> {
    const token = this.token();
    if (!token) throw new FloorAssistError('FLOOR_ASSIST_TOKEN is not set');
    const key = `${method} ${pathAndQuery} ${body === undefined ? '' : JSON.stringify(body)}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl()}${pathAndQuery}`, {
        method,
        headers: {
          accept: 'application/json',
          'X-Sync-Token': token,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.warn(`Floor Assist ${method} ${pathAndQuery.split('?')[0]} failed: ${(error as Error).name}`);
      throw new FloorAssistError('Floor Assist did not answer');
    }
    if (!res.ok) {
      this.logger.warn(`Floor Assist ${method} ${pathAndQuery.split('?')[0]} answered HTTP ${res.status}`);
      throw new FloorAssistError(`Floor Assist answered HTTP ${res.status}`);
    }
    let value: unknown;
    try {
      value = await res.json();
    } catch {
      throw new FloorAssistError('Floor Assist sent a body that is not JSON');
    }
    if (ttlMs <= 0) return value as T; // D220: answers tied to a customer's phone are never kept
    if (this.cache.size >= CACHE_MAX) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { at: Date.now(), value });
    return value as T;
  }
}
