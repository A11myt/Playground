export type Operator = "+" | "-" | "*" | "/";

/** How operators are shown to people (display, history, copied text). */
export const OPERATOR_LABEL: Record<Operator, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

export interface CalculatorState {
  /** What the display currently shows. */
  display: string;
  /** Left-hand operand waiting for the next number, or null. */
  stored: number | null;
  /** Pending operator, or null. */
  operator: Operator | null;
  /** Next digit starts a fresh number instead of appending. */
  overwrite: boolean;
  /** Display shows "Error"; only digits/clear leave this state. */
  error: boolean;
  /**
   * Operation of the last "=", so pressing "=" again repeats it like a pocket
   * calculator (2 + 3 = = → 8). Cleared by anything but "=" and "±".
   */
  repeat: { operator: Operator; operand: number } | null;
}

export type CalculatorAction =
  | { type: "digit"; digit: string }
  | { type: "operator"; operator: Operator }
  | { type: "equals" }
  | { type: "clear" }
  | { type: "delete" }
  | { type: "percent" }
  /** ± : flips the sign of the number on the display. */
  | { type: "negate" }
  /** Puts a number on the display (e.g. from the history); pending operation stays. */
  | { type: "recall"; value: string };

export const initialCalculatorState: CalculatorState = {
  display: "0",
  stored: null,
  operator: null,
  overwrite: false,
  error: false,
  repeat: null,
};

/** Rounds away floating-point noise (0.1 + 0.2 → "0.3"). */
export function formatNumber(value: number): string {
  return String(Number(value.toPrecision(12)));
}

export function applyOperator(a: number, operator: Operator, b: number): number {
  switch (operator) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      if (b === 0) throw new Error("Division by zero");
      return a / b;
  }
}

const errorState: CalculatorState = { ...initialCalculatorState, display: "Error", overwrite: true, error: true };

function compute(state: CalculatorState): number | null {
  if (state.stored === null || state.operator === null) return null;
  const result = applyOperator(state.stored, state.operator, Number(state.display));
  return Number.isFinite(result) ? result : null;
}

export function calculatorReducer(state: CalculatorState, action: CalculatorAction): CalculatorState {
  const next = reduce(state, action);
  // "= =" repeats only directly after "=" (± in between is fine: "5 + 3 = ± =").
  if (next.repeat !== null && next !== state && action.type !== "equals" && action.type !== "negate") {
    return { ...next, repeat: null };
  }
  return next;
}

/**
 * The operation "=" would run now: the pending one, or the repeated last one.
 * Used for the history, so "= =" shows up as its own calculation.
 */
export function pendingOperation(state: CalculatorState): { a: number; operator: Operator; b: number } | null {
  if (state.error) return null;
  if (state.stored !== null && state.operator !== null) {
    return { a: state.stored, operator: state.operator, b: Number(state.display) };
  }
  if (state.repeat !== null) {
    return { a: Number(state.display), operator: state.repeat.operator, b: state.repeat.operand };
  }
  return null;
}

function reduce(state: CalculatorState, action: CalculatorAction): CalculatorState {
  switch (action.type) {
    case "digit": {
      const { digit } = action;
      if (!/^[0-9.]$/.test(digit)) return state;
      if (state.overwrite || state.error) {
        return { ...state, error: false, overwrite: false, display: digit === "." ? "0." : digit };
      }
      if (digit === "." && state.display.includes(".")) return state;
      const display = state.display === "0" && digit !== "." ? digit : state.display + digit;
      return { ...state, display };
    }

    case "operator": {
      if (state.error) return state;
      // Chaining (2 + 3 *): resolve the pending operation first.
      // Pressing a second operator right after the first just replaces it.
      if (state.operator !== null && state.stored !== null && !state.overwrite) {
        try {
          const result = compute(state);
          if (result === null) return errorState;
          return { ...state, display: formatNumber(result), stored: result, operator: action.operator, overwrite: true };
        } catch {
          return errorState;
        }
      }
      return { ...state, stored: Number(state.display), operator: action.operator, overwrite: true };
    }

    case "equals": {
      const op = pendingOperation(state);
      if (op === null) return state;
      try {
        const result = applyOperator(op.a, op.operator, op.b);
        if (!Number.isFinite(result)) return errorState;
        return {
          ...initialCalculatorState,
          display: formatNumber(result),
          overwrite: true,
          repeat: { operator: op.operator, operand: op.b },
        };
      } catch {
        return errorState;
      }
    }

    case "clear":
      return initialCalculatorState;

    case "delete": {
      if (state.error || state.overwrite) return { ...state, display: "0", error: false, overwrite: false };
      const display = state.display.slice(0, -1);
      return { ...state, display: display === "" || display === "-" ? "0" : display };
    }

    case "recall": {
      const value = Number(action.value);
      if (action.value.trim() === "" || !Number.isFinite(value)) return state;
      return { ...state, display: formatNumber(value), overwrite: true, error: false };
    }

    case "negate": {
      if (state.error || state.display === "0") return state;
      const display = state.display.startsWith("-") ? state.display.slice(1) : `-${state.display}`;
      // Keeps `overwrite`: after "=" the next digit still starts a new number.
      return { ...state, display };
    }

    case "percent": {
      if (state.error) return state;
      const current = Number(state.display);
      // Like a pocket calculator: "200 + 10 %" means 10 % of 200.
      const value =
        state.stored !== null && (state.operator === "+" || state.operator === "-")
          ? (state.stored * current) / 100
          : current / 100;
      return { ...state, display: formatNumber(value), overwrite: true };
    }
  }
}
