import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs';
import { RealtimeService } from './realtime.service';

const READ_ONLY = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Every successful write (a session step, a stock scan, a bill reported by U•POS, an FMP callback) wakes the open pages. */
@Injectable()
export class ChangeInterceptor implements NestInterceptor {
  constructor(private readonly realtime: RealtimeService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const { method } = context.switchToHttp().getRequest<{ method: string }>();
    if (READ_ONLY.has(method)) return next.handle();
    return next.handle().pipe(tap(() => this.realtime.emitChange()));
  }
}
