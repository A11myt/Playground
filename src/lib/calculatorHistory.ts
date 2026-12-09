import {
  CalculatorAction,
  CalculatorState,
  OPERATOR_LABEL,
  Operator,
  calculatorReducer,
  formatNumber,
  initialCalculatorState,
  pendingOperation,
} from "./calculator";

/** One finished calculation, e.g. 12 + 30 = 42. Numbers are kept as display strings. */
export interface BinaryHistoryEntry {
  a: string;
  operator: Operator;
  b: string;
  result: string;
}

/** A longer calculation from the command palette, e.g. "2 + 3 × 4" = 14. */
export interface ExpressionHistoryEntry {
  expression: string;
  result: string;
}

export type HistoryEntry = BinaryHistoryEntry | ExpressionHistoryEntry;

/** Left side of an entry as shown: "12 + 30" or "2 + 3 × 4". */
export function entryCalculation(entry: HistoryEntry): string {
  return "expression" in entry ? entry.expression : `${entry.a} ${OPERATOR_LABEL[entry.operator]} ${entry.b}`;
}

/** Puts a calculation in front of a stored history (newest first, limit kept). */
export function prependHistory(history: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...history].slice(0, CALC_HISTORY_LIMIT);
}

export const CALC_HISTORY_KEY = "calculator.history";
export const CALC_HISTORY_LIMIT = 10;

export interface CalculatorWithHistory {
  calc: CalculatorState;
  /** Newest first, at most CALC_HISTORY_LIMIT entries. */
  history: HistoryEntry[];
}

export type CalculatorHistoryAction =
  | CalculatorAction
  | { type: "clearHistory" }
  | { type: "loadHistory"; history: HistoryEntry[] };

export const initialCalculatorWithHistory: CalculatorWithHistory = {
  calc: initialCalculatorState,
  history: [],
};

/** The entry produced by pressing "=" in `prev`, or null if "=" does nothing or fails. */
export function historyEntryFor(prev: CalculatorState, next: CalculatorState): BinaryHistoryEntry | null {
  const op = pendingOperation(prev);
  if (op === null || next.error) return null;
  return {
    a: formatNumber(op.a),
    operator: op.operator,
    b: formatNumber(op.b),
    result: next.display,
  };
}

export function calculatorWithHistoryReducer(
  state: CalculatorWithHistory,
  action: CalculatorHistoryAction,
): CalculatorWithHistory {
  switch (action.type) {
    case "clearHistory":
      return { ...state, history: [] };
    case "loadHistory":
      return { ...state, history: action.history.slice(0, CALC_HISTORY_LIMIT) };
    default: {
      const calc = calculatorReducer(state.calc, action);
      if (action.type !== "equals" || calc === state.calc) return { ...state, calc };
      const entry = historyEntryFor(state.calc, calc);
      if (!entry) return { ...state, calc };
      return { calc, history: prependHistory(state.history, entry) };
    }
  }
}

/** History as plain text for the clipboard, oldest first, one calculation per line. */
export function historyToText(history: readonly HistoryEntry[]): string {
  return [...history]
    .reverse()
    .map((entry) => `${entryCalculation(entry)} = ${entry.result}`)
    .join("\n");
}

const OPERATORS: readonly string[] = ["+", "-", "*", "/"];
const isNumberString = (v: unknown): v is string => typeof v === "string" && v !== "" && Number.isFinite(Number(v));

/** A valid stored entry with only the known fields, or null. */
function toHistoryEntry(value: unknown): HistoryEntry | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!isNumberString(v.result)) return null;
  if (typeof v.expression === "string" && v.expression.trim() !== "") {
    return { expression: v.expression.slice(0, 200), result: v.result };
  }
  if (isNumberString(v.a) && isNumberString(v.b) && OPERATORS.includes(v.operator as string)) {
    return { a: v.a, operator: v.operator as Operator, b: v.b, result: v.result };
  }
  return null;
}

/** Parses stored JSON; anything unusable becomes an empty history, bad entries are dropped. */
export function parseHistory(raw: string | null): HistoryEntry[] {
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data
    .map(toHistoryEntry)
    .filter((e): e is HistoryEntry => e !== null)
    .slice(0, CALC_HISTORY_LIMIT);
}
