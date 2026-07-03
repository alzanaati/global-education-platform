import { type Paginated, type PaginationMeta } from '@gep/types';

/**
 * Build the canonical paginated envelope from a page of items and the total
 * count. Used by every list endpoint to guarantee a consistent shape.
 */
export function buildPaginated<T>(
  items: T[],
  totalItems: number,
  page: number,
  pageSize: number,
): Paginated<T> {
  const totalPages = pageSize > 0 ? Math.ceil(totalItems / pageSize) : 0;
  const pagination: PaginationMeta = {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };

  return {
    success: true,
    data: items,
    meta: { timestamp: new Date().toISOString(), pagination },
  };
}
