/**
 * Removes all whitespace that is *outside* double quotes, keeps quoted parts
 * untouched. `a b "c d" e` → `ab"c d"e`.
 *
 * Inside a quoted part a backslash escapes the next character, so `\"` does
 * not end the string (like in JSON): `"a \" b" c` → `"a \" b"c`.
 */
export function cutText(input: string): string {
  let result = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (inQuotes) {
      result += char;
      if (char === "\\" && i + 1 < input.length) {
        result += input[++i];
      } else if (char === '"') {
        inQuotes = false;
      }
    } else if (char === '"') {
      inQuotes = true;
      result += char;
    } else if (!/\s/.test(char)) {
      result += char;
    }
  }

  return result;
}
