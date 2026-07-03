import { type ApiResponse, type ResponseMeta } from '@gep/types';
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { type Observable, map } from 'rxjs';

/** Marker used by controllers that already return a fully-formed envelope. */
export const RAW_RESPONSE = Symbol('RAW_RESPONSE');

interface MaybeEnvelope {
  success?: boolean;
  meta?: ResponseMeta;
}

/**
 * Wraps controller return values in the canonical {@link ApiResponse} envelope.
 * If a handler already returns an object with a `success` field (e.g. it built
 * its own paginated envelope), it is passed through untouched.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T> | T> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T> | T> {
    return next.handle().pipe(
      map((data): ApiResponse<T> | T => {
        if (data && typeof data === 'object' && 'success' in (data as MaybeEnvelope)) {
          return data;
        }
        return {
          success: true,
          data,
          meta: { timestamp: new Date().toISOString() },
        };
      }),
    );
  }
}
