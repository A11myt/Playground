/**
 * Removes all whitespace that is *outside* double quotes, keeps quoted parts
 * untouched. `a b "c d" e` → `ab"c d"e`.
 */
export function cutText(input: string): string {
  return input
    .split('"')
    .map((part, index) => (index % 2 === 0 ? part.replace(/\s+/g, "") : part))
    .join('"');
}
