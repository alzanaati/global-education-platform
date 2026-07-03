/**
 * Deterministic slugify: lowercases, strips diacritics, and replaces any
 * non-alphanumeric run with a single hyphen.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip combining diacritical marks
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Produce a slug that is unique given an existence check. Appends `-2`, `-3`,
 * … until `exists` returns false. Bounded to avoid pathological loops.
 */
export async function uniqueSlug(
  base: string,
  exists: (candidate: string) => Promise<boolean>,
): Promise<string> {
  const root = slugify(base) || 'item';
  if (!(await exists(root))) return root;
  for (let i = 2; i < 1_000; i++) {
    const candidate = `${root}-${i}`;
    if (!(await exists(candidate))) return candidate;
  }
  // Extremely unlikely fallback: append a monotonic suffix.
  return `${root}-${Math.floor(performance.now())}`;
}
