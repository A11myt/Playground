/**
 * Arithmetic in the command palette: `2+3*4`, `(1,5+2)*3`, `200 + 19 %`.
 *
 * Supports + − × ÷ (also typed as `-`, `*`, `x`, `/`), `^`, brackets, unary
 * minus, decimal comma or point and `%`. Like the Calculator tool, `a + b %`
 * and `a − b %` mean "b percent of a" (200 + 10 % = 220); otherwise `b %` is
 * b / 100 (50 × 10 % = 5, 100 + (10 %) = 100.1).
 *
 * Pure logic, no React.
 */
import { formatNumber } from "./calculator";

export type MathResult =
  /** `expression` is the input written nicely (`2 + 3 × 4`), `result` the formatted number. */
  | { kind: "result"; expression: string; result: string; value: number }
  /** Looks like a calculation but is incomplete or impossible. */
  | { kind: "invalid"; hint: string };

type Token =
  | { type: "num"; value: number; text: string }
  | { type: "op"; op: "+" | "-" | "*" | "/" | "^" }
  | { type: "("; }
  | { type: ")"; }
  | { type: "%"; };

const OP_ALIASES: Record<string, "+" | "-" | "*" | "/" | "^"> = {
  "+": "+", "-": "-", "−": "-", "–": "-",
  "*": "*", "×": "*", x: "*", X: "*", "·": "*",
  "/": "/", "÷": "/",
  "^": "^",
};

const ALLOWED = /^[\d\s.,+\-−–*×xX·/÷^()%]+$/;

class MathError extends Error {}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    const num = /^(\d+(?:[.,]\d*)?|[.,]\d+)/.exec(text.slice(i));
    if (num) {
      const raw = num[1];
      i += raw.length;
      // "1.000,5" or "1,2,3": two separators are not a number we understand.
      if (/^[.,]/.test(text.slice(i)) && /\d/.test(text[i + 1] ?? "")) throw new MathError("Nur ein Komma pro Zahl, ohne Tausenderpunkte");
      const value = Number(raw.replace(",", "."));
      tokens.push({ type: "num", value, text: formatNumber(value) });
      continue;
    }
    if (c === "(" || c === ")" || c === "%") tokens.push({ type: c });
    else if (OP_ALIASES[c]) tokens.push({ type: "op", op: OP_ALIASES[c] });
    else throw new MathError("Unbekanntes Zeichen");
    i++;
  }
  return tokens;
}

/** Recursive descent with the usual precedence: ^ before × ÷ before + −. */
function parse(tokens: Token[]): number {
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (op: string) => {
    const t = peek();
    return t?.type === "op" && t.op === op;
  };

  // Returns whether the term is a bare percentage ("10 %"), for `a + b %`.
  const term = (): { value: number; percent: boolean } => {
    let { value, percent } = unary();
    while (isOp("*") || isOp("/")) {
      const op = (tokens[pos++] as { op: string }).op;
      const right = unary().value;
      if (op === "/" && right === 0) throw new MathError("Durch 0 teilen geht nicht");
      value = op === "*" ? value * right : value / right;
      percent = false;
    }
    return { value, percent };
  };

  const expr = (): number => {
    let value = term().value;
    while (isOp("+") || isOp("-")) {
      const op = (tokens[pos++] as { op: string }).op;
      const right = term();
      const amount = right.percent ? (value * right.value) : right.value;
      value = op === "+" ? value + amount : value - amount;
    }
    return value;
  };

  function unary(): { value: number; percent: boolean } {
    if (isOp("-") || isOp("+")) {
      const sign = (tokens[pos++] as { op: string }).op === "-" ? -1 : 1;
      const inner = unary();
      return { value: sign * inner.value, percent: inner.percent };
    }
    return power();
  }

  function power(): { value: number; percent: boolean } {
    const base = postfix();
    if (!isOp("^")) return base;
    pos++;
    return { value: Math.pow(base.value, unary().value), percent: false };
  }

  function postfix(): { value: number; percent: boolean } {
    let value = primary();
    let percent = false;
    while (peek()?.type === "%") {
      pos++;
      value /= 100;
      percent = true;
    }
    return { value, percent };
  }

  function primary(): number {
    const t = tokens[pos++];
    if (!t) throw new MathError("Rechnung zu Ende tippen");
    if (t.type === "num") return t.value;
    if (t.type === "(") {
      const value = expr();
      if (peek()?.type !== ")") throw new MathError(pos >= tokens.length ? "Klammer schließen" : "Klammer passt nicht");
      pos++;
      return value;
    }
    throw new MathError(t.type === ")" ? "Klammer passt nicht" : "Zahl fehlt");
  }

  const value = expr();
  if (pos < tokens.length) throw new MathError(peek()?.type === ")" ? "Klammer passt nicht" : "Rechenzeichen fehlt");
  return value;
}

const LABEL = { "+": "+", "-": "−", "*": "×", "/": "÷", "^": "^" } as const;

/** The input written nicely: `2+3*4` → `2 + 3 × 4`, `-(1,5)` → `−(1.5)`. */
function pretty(tokens: Token[]): string {
  let out = "";
  tokens.forEach((t, i) => {
    const prev = tokens[i - 1];
    if (t.type === "num") out += t.text;
    else if (t.type === "(" || t.type === ")") out += t.type;
    else if (t.type === "%") out += " %";
    else {
      // Sign at the start, after "(" or after another operator: no spaces.
      const unary = !prev || prev.type === "(" || prev.type === "op";
      out += unary ? LABEL[t.op] : ` ${LABEL[t.op]} `;
    }
  });
  return out;
}

/**
 * Evaluates the palette input; null if it is not a calculation (no digit,
 * letters, a bare number, or a task starting with "+"). A leading "=" forces
 * a calculation (`=+5`).
 */
export function evaluateMath(input: string): MathResult | null {
  let text = input.trim();
  const forced = text.startsWith("=");
  if (forced) text = text.slice(1).trim();
  if (!text || !ALLOWED.test(text) || !/\d/.test(text)) return null;
  if (!forced && text.startsWith("+")) return null; // `+ 5 Brötchen` is a task
  let tokens: Token[];
  try {
    tokens = tokenize(text);
  } catch (e) {
    return { kind: "invalid", hint: (e as Error).message };
  }
  // A plain number ("12", "-3") is a search for a tool key, not a calculation.
  const hasOperation = tokens.some((t) => t.type !== "num" && !(t.type === "op" && t.op === "-"))
    || tokens.filter((t) => t.type === "num").length > 1;
  if (!hasOperation && !forced) return null;
  try {
    const value = parse(tokens);
    if (!Number.isFinite(value)) return { kind: "invalid", hint: "Ergebnis zu groß" };
    return { kind: "result", expression: pretty(tokens), result: formatNumber(value), value };
  } catch (e) {
    if (e instanceof MathError) return { kind: "invalid", hint: e.message };
    throw e;
  }
}
