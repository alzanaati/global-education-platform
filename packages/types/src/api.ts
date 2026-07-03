/**
 * Transport-level contracts shared by the API and the web client.
 * The API's global response interceptor and exception filter produce exactly
 * these envelopes so the client can rely on a single, stable shape.
 */

/** Standard success envelope wrapping any payload. */
export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: ResponseMeta;
}

/** Standard error envelope. Never leaks stack traces in production. */
export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    /** Field-level validation details, keyed by property path. */
    details?: Record<string, string[]>;
    /** Correlation id for tracing this request across services/logs. */
    traceId?: string;
  };
}

export interface ResponseMeta {
  timestamp: string;
  pagination?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/** Query parameters for cursor/offset paginated list endpoints. */
export interface PaginationQuery {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
}

export type Paginated<T> = ApiResponse<T[]> & {
  meta: ResponseMeta & { pagination: PaginationMeta };
};
