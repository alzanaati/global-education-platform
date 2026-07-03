import { type ApiError } from '@gep/types';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { type Request, type Response } from 'express';

/**
 * Converts every thrown error into the canonical {@link ApiError} envelope.
 * - Maps HttpExceptions to their status + message.
 * - Extracts class-validator field errors into `error.details`.
 * - Never leaks stack traces or internal messages in production.
 * - Attaches the request correlation id as `traceId` for cross-log tracing.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly isProduction: boolean) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { id?: string }>();

    const { status, code, message, details } = this.normalize(exception);
    const traceId = request.id ?? (request.headers['x-request-id'] as string | undefined);

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status} ${code}: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(`${request.method} ${request.url} -> ${status} ${code}: ${message}`);
    }

    const body: ApiError = {
      success: false,
      error: {
        code,
        message: this.isProduction && status >= 500 ? 'Internal server error' : message,
        ...(details ? { details } : {}),
        ...(traceId ? { traceId } : {}),
      },
    };

    response.status(status).json(body);
  }

  private normalize(exception: unknown): {
    status: number;
    code: string;
    message: string;
    details?: Record<string, string[]>;
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        return { status, code: this.codeFromStatus(status), message: res };
      }

      const payload = res as {
        message?: string | string[];
        error?: string;
        code?: string;
      };
      const rawMessage = payload.message;
      const details = Array.isArray(rawMessage)
        ? this.groupValidationErrors(rawMessage)
        : undefined;
      const message = Array.isArray(rawMessage)
        ? 'Validation failed'
        : (rawMessage ?? payload.error ?? exception.message);

      return {
        status,
        code: payload.code ?? this.codeFromStatus(status),
        message,
        details,
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: exception instanceof Error ? exception.message : 'Unexpected error',
    };
  }

  /** class-validator returns flat strings like "email must be an email". */
  private groupValidationErrors(messages: string[]): Record<string, string[]> {
    const grouped: Record<string, string[]> = {};
    for (const msg of messages) {
      const field = msg.split(' ')[0] ?? '_';
      (grouped[field] ??= []).push(msg);
    }
    return grouped;
  }

  private codeFromStatus(status: number): string {
    const map: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'RATE_LIMITED',
    };
    return map[status] ?? 'ERROR';
  }
}
