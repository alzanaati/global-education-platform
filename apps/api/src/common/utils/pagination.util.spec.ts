import { buildPaginated } from './pagination.util';

describe('buildPaginated', () => {
  it('computes pagination metadata for a middle page', () => {
    const result = buildPaginated([1, 2, 3], 25, 2, 10);

    expect(result.success).toBe(true);
    expect(result.data).toEqual([1, 2, 3]);
    expect(result.meta.pagination).toMatchObject({
      page: 2,
      pageSize: 10,
      totalItems: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });

  it('flags first page without a previous page', () => {
    const { meta } = buildPaginated([], 0, 1, 20);
    expect(meta.pagination.hasPreviousPage).toBe(false);
    expect(meta.pagination.hasNextPage).toBe(false);
    expect(meta.pagination.totalPages).toBe(0);
  });

  it('flags the last page without a next page', () => {
    const { meta } = buildPaginated([1], 21, 3, 10);
    expect(meta.pagination.hasNextPage).toBe(false);
    expect(meta.pagination.hasPreviousPage).toBe(true);
  });
});
