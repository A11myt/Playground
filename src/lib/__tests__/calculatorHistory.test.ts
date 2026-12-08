import { describe, expect, it } from "vitest";
import { CalculatorAction } from "../calculator";
import {
  CALC_HISTORY_LIMIT,
  CalculatorHistoryAction,
  CalculatorWithHistory,
  calculatorWithHistoryReducer,
  historyToText,
  initialCalculatorWithHistory,
  parseHistory,
  prependHistory,
} from "../calculatorHistory";

function press(keys: string, start: CalculatorWithHistory = initialCalculatorWithHistory): CalculatorWithHistory {
  return [...keys].reduce((state, key) => {
    let action: CalculatorAction;
    if ("+-*/".includes(key)) action = { type: "operator", operator: key as "+" };
    else if (key === "=") action = { type: "equals" };
    else if (key === "C") action = { type: "clear" };
    else action = { type: "digit", digit: key };
    return calculatorWithHistoryReducer(state, action);
  }, start);
}

describe("calculatorWithHistoryReducer", () => {
  it("records finished calculations, newest first", () => {
    const state = press("12+30=6*7=");
    expect(state.calc.display).toBe("42");
    expect(state.history).toEqual([
      { a: "6", operator: "*", b: "7", result: "42" },
      { a: "12", operator: "+", b: "30", result: "42" },
    ]);
  });

  it("records chained calculations with the intermediate result as left operand", () => {
    expect(press("2+3*4=").history).toEqual([{ a: "5", operator: "*", b: "4", result: "20" }]);
  });

  it("cleans up floating-point noise and trailing dots", () => {
    expect(press("0.1+0.2=").history[0]).toEqual({ a: "0.1", operator: "+", b: "0.2", result: "0.3" });
    expect(press("5+2.=").history[0]).toMatchObject({ b: "2" });
  });

  it("records each repeated = as its own calculation", () => {
    expect(press("2+3==").history).toEqual([
      { a: "5", operator: "+", b: "3", result: "8" },
      { a: "2", operator: "+", b: "3", result: "5" },
    ]);
  });

  it("ignores = without a pending operation and failed calculations", () => {
    expect(press("42=").history).toEqual([]);
    expect(press("42==").history).toEqual([]);
    expect(press("1/0=").history).toEqual([]);
  });

  it("keeps the history on clear, but clearHistory empties it", () => {
    const state = press("1+1=C");
    expect(state.history).toHaveLength(1);
    expect(calculatorWithHistoryReducer(state, { type: "clearHistory" }).history).toEqual([]);
  });

  it(`keeps at most ${CALC_HISTORY_LIMIT} entries`, () => {
    const state = press("1+1=".repeat(CALC_HISTORY_LIMIT + 3));
    expect(state.history).toHaveLength(CALC_HISTORY_LIMIT);
  });

  it("recall puts a result on the display and keeps the pending operation", () => {
    let state = press("10+");
    state = calculatorWithHistoryReducer(state, { type: "recall", value: "32" } as CalculatorHistoryAction);
    expect(state.calc.display).toBe("32");
    expect(press("=", state).calc.display).toBe("42");
  });

  it("recall ignores values that are not numbers", () => {
    const state = press("7");
    expect(calculatorWithHistoryReducer(state, { type: "recall", value: "abc" }).calc).toBe(state.calc);
    expect(calculatorWithHistoryReducer(state, { type: "recall", value: "" }).calc).toBe(state.calc);
  });
});

describe("parseHistory", () => {
  it("returns an empty list for missing or broken data", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("{nope")).toEqual([]);
    expect(parseHistory('{"a":"1"}')).toEqual([]);
  });

  it("round-trips entries and drops invalid ones and extra fields", () => {
    const good = { a: "1", operator: "+", b: "2", result: "3" };
    const raw = JSON.stringify([
      { ...good, extra: true },
      { ...good, operator: "^" },
      { ...good, result: "Error" },
      { ...good, a: 1 },
      null,
    ]);
    expect(parseHistory(raw)).toEqual([good]);
  });

  it("caps a too-long stored list", () => {
    const entries = Array.from({ length: 30 }, () => ({ a: "1", operator: "+", b: "1", result: "2" }));
    expect(parseHistory(JSON.stringify(entries))).toHaveLength(CALC_HISTORY_LIMIT);
  });
});

describe("historyToText", () => {
  it("lists calculations oldest first with the display operators", () => {
    const state = press("C9/4=C7-10=C6*7=", press("12+30="));
    expect(historyToText(state.history)).toBe("12 + 30 = 42\n9 ÷ 4 = 2.25\n7 − 10 = -3\n6 × 7 = 42");
  });
  it("is empty for an empty history", () => {
    expect(historyToText([])).toBe("");
  });
});

describe("expression entries (from the command palette)", () => {
  const expr = { expression: "2 + 3 × 4", result: "14" };
  it("survive storing and reading, mixed with normal entries", () => {
    const history = prependHistory([{ a: "1", operator: "+", b: "1", result: "2" }], expr);
    expect(parseHistory(JSON.stringify(history))).toEqual(history);
    expect(historyToText(history)).toBe("1 + 1 = 2\n2 + 3 × 4 = 14");
  });
  it("drops broken ones and extra fields", () => {
    const raw = JSON.stringify([{ expression: "", result: "1" }, { expression: "1+1", result: "x" }, { ...expr, evil: 1 }]);
    expect(parseHistory(raw)).toEqual([expr]);
  });
  it("keeps the limit when prepending", () => {
    const full = Array.from({ length: CALC_HISTORY_LIMIT }, () => expr);
    expect(prependHistory(full, { expression: "1 + 1", result: "2" })).toHaveLength(CALC_HISTORY_LIMIT);
  });
});
