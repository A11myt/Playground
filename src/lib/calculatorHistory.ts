import { CalculatorAction, CalculatorState, OPERATOR_LABEL, Operator, calculatorReducer, formatNumber, initialCalculatorState } from "./calculator";

/** One finished calculation, e.g. 12 + 30 = 42. Numbers are kept as display strings. */
export interface HistoryEntry {
  a: string;
  operator: Operator;
  b: string;
  result: string;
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
export function historyEntryFor(prev: CalculatorState, next: CalculatorState): HistoryEntry | null {
  if (prev.error || prev.stored === null || prev.operator === null || next.error) return null;
  return {
    a: formatNumber(prev.stored),
    operator: prev.operator,
    b: formatNumber(Number(prev.display)),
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
      return { calc, history: [entry, ...state.history].slice(0, CALC_HISTORY_LIMIT) };
    }
  }
}

/** History as plain text for the clipboard, oldest first, one calculation per line. */
export function historyToText(history: readonly HistoryEntry[]): string {
  return [...history]
    .reverse()
    .map(({ a, operator, b, result }) => `${a} ${OPERATOR_LABEL[operator]} ${b} = ${result}`)
    .join("\n");
}

const OPERATORS: readonly string[] = ["+", "-", "*", "/"];
const isNumberString = (v: unknown): v is string => typeof v === "string" && v !== "" && Number.isFinite(Number(v));

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return isNumberString(v.a) && isNumberString(v.b) && isNumberString(v.result) && OPERATORS.includes(v.operator as string);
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
    .filter(isHistoryEntry)
    .slice(0, CALC_HISTORY_LIMIT)
    .map(({ a, operator, b, result }) => ({ a, operator, b, result }));
}
