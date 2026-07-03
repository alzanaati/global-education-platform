import { slugify, uniqueSlug } from './slug.util';

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('Mastering PostgreSQL')).toBe('mastering-postgresql');
  });

  it('strips diacritics', () => {
    expect(slugify('Café Crème')).toBe('cafe-creme');
  });

  it('collapses non-alphanumeric runs and trims hyphens', () => {
    expect(slugify('  Hello --- World!!!  ')).toBe('hello-world');
  });

  it('handles empty-ish input', () => {
    expect(slugify('!!!')).toBe('');
  });
});

describe('uniqueSlug', () => {
  it('returns the base slug when free', async () => {
    const result = await uniqueSlug('New Course', () => Promise.resolve(false));
    expect(result).toBe('new-course');
  });

  it('suffixes until a free slug is found', async () => {
    const taken = new Set(['new-course', 'new-course-2']);
    const result = await uniqueSlug('New Course', (c) => Promise.resolve(taken.has(c)));
    expect(result).toBe('new-course-3');
  });

  it('falls back to "item" for empty input', async () => {
    const result = await uniqueSlug('!!!', () => Promise.resolve(false));
    expect(result).toBe('item');
  });
});
