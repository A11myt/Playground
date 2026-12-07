import { describe, expect, it } from "vitest";
import {
  CalculatorAction,
  CalculatorState,
  calculatorReducer,
  formatNumber,
  initialCalculatorState,
} from "../calculator";

/** Feeds a key sequence like "12+3=" through the reducer. */
function press(keys: string, start: CalculatorState = initialCalculatorState): CalculatorState {
  return [...keys].reduce((state, key) => {
    let action: CalculatorAction;
    if ("+-*/".includes(key)) action = { type: "operator", operator: key as "+" };
    else if (key === "=") action = { type: "equals" };
    else if (key === "C") action = { type: "clear" };
    else if (key === "<") action = { type: "delete" };
    else if (key === "%") action = { type: "percent" };
    else if (key === "~") action = { type: "negate" };
    else action = { type: "digit", digit: key };
    return calculatorReducer(state, action);
  }, start);
}

describe("calculatorReducer", () => {
  it("does basic arithmetic", () => {
    expect(press("12+30=").display).toBe("42");
    expect(press("7-10=").display).toBe("-3");
    expect(press("6*7=").display).toBe("42");
    expect(press("9/4=").display).toBe("2.25");
  });

  it("chains operations left to right", () => {
    const state = press("2+3*");
    expect(state.display).toBe("5");
    expect(press("4=", state).display).toBe("20");
  });

  it("replaces the operator when two are pressed in a row", () => {
    expect(press("8+-3=").display).toBe("5");
  });

  it("starts a new number after a result instead of appending", () => {
    expect(press("1+1=5").display).toBe("5");
  });

  it("keeps calculating with the result", () => {
    expect(press("1+1=*10=").display).toBe("20");
  });

  it("ignores a second decimal point and handles a leading dot", () => {
    expect(press("1.2.3").display).toBe("1.23");
    expect(press("1+.5=").display).toBe("1.5");
  });

  it("removes floating point noise", () => {
    expect(press(".1+.2=").display).toBe("0.3");
    expect(formatNumber(1 / 3)).toBe("0.333333333333");
  });

  it("shows Error on division by zero and recovers on next digit", () => {
    const err = press("5/0=");
    expect(err.display).toBe("Error");
    expect(err.error).toBe(true);
    expect(press("+", err).display).toBe("Error");
    expect(press("3+4=", err).display).toBe("7");
  });

  it("deletes the last digit, falling back to 0", () => {
    expect(press("123<").display).toBe("12");
    expect(press("1<<").display).toBe("0");
    expect(press("1-9=<").display).toBe("0");
  });

  it("clears everything", () => {
    expect(press("12+3C")).toEqual(initialCalculatorState);
  });

  it("treats percent like a pocket calculator", () => {
    expect(press("50%").display).toBe("0.5");
    expect(press("200+10%=").display).toBe("220");
    expect(press("200*10%=").display).toBe("20");
  });

  it("does nothing on equals without an operator", () => {
    expect(press("42=").display).toBe("42");
  });
});

describe("repeated equals", () => {
  it("repeats the last operation like a pocket calculator", () => {
    expect(press("2+3==").display).toBe("8");
    expect(press("2+3===").display).toBe("11");
    expect(press("10-1==").display).toBe("8");
    expect(press("2*3==").display).toBe("18");
    expect(press("100/2==").display).toBe("25");
  });
  it("uses the second operand, also after a chain", () => {
    expect(press("2+3*4==").display).toBe("80");
  });
  it("keeps repeating after ± on the result", () => {
    expect(press("5+3=~=").display).toBe("-5");
  });
  it("stops repeating once anything else is pressed", () => {
    expect(press("2+3=7=").display).toBe("7");
    expect(press("2+3=C=").display).toBe("0");
    expect(press("2+3=<=").display).toBe("0");
    expect(press("2+3=%=").display).toBe("0.05");
  });
  it("shows Error when the repeat divides by zero or overflows", () => {
    expect(press("5/0=").error).toBe(true);
    const big = press("9".repeat(12) + "*" + "9".repeat(12) + "=");
    let state = big;
    for (let i = 0; i < 40 && !state.error; i++) state = calculatorReducer(state, { type: "equals" });
    expect(state.error).toBe(true);
    expect(state.display).toBe("Error");
  });
});

describe("negate (±)", () => {
  it("flips the sign of the number being typed and keeps typing", () => {
    expect(press("5~").display).toBe("-5");
    expect(press("5~3").display).toBe("-53");
    expect(press("5~~").display).toBe("5");
    expect(press("0.~5").display).toBe("-0.5");
  });
  it("leaves 0 and errors alone", () => {
    expect(press("~").display).toBe("0");
    expect(press("5/0=~").display).toBe("Error");
  });
  it("works on the second operand and on a result", () => {
    expect(press("10-3~=").display).toBe("13");
    expect(press("2*3=~").display).toBe("-6");
    // After "=" the next digit still starts a new number.
    expect(press("2*3=~4").display).toBe("4");
    expect(press("2*3=~+1=").display).toBe("-5");
  });
  it("delete on a single negative digit goes back to 0", () => {
    expect(press("7~<").display).toBe("0");
  });
});
