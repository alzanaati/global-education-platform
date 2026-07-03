import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { type Request, type Response } from 'express';
import { type Observable, tap } from 'rxjs';

import { MetricsService } from './metrics.service';

/** Records HTTP latency + counts per (method, route, status) into Prometheus. */
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const start = process.hrtime.bigint();

    const record = (status: number): void => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      // Prefer the matched route pattern to bound label cardinality.
      const routePattern = (req as { route?: { path?: string } }).route?.path;
      const route = routePattern ?? req.path ?? 'unknown';
      this.metrics.observe(req.method, route, status, seconds);
    };

    return next.handle().pipe(
      tap({
        next: () => record(res.statusCode),
        error: (err: { status?: number }) => record(err.status ?? 500),
      }),
    );
  }
}
