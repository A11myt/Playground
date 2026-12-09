import { describe, expect, it } from "vitest";
import { evaluateMath } from "../paletteMath";

const result = (input: string) => {
  const r = evaluateMath(input);
  return r?.kind === "result" ? r.result : r;
};

describe("evaluateMath", () => {
  it("respects precedence and brackets", () => {
    expect(result("2+3*4")).toBe("14");
    expect(result("(2+3)*4")).toBe("20");
    expect(result("10-4-3")).toBe("3");
    expect(result("2^3^2")).toBe("512");
    expect(result("-2^2")).toBe("-4");
    expect(result("2*-3")).toBe("-6");
  });

  it("accepts decimal comma, typographic operators and x", () => {
    expect(result("1,5 * 2")).toBe("3");
    expect(result("7 ÷ 2")).toBe("3.5");
    expect(result("3 × 4 − 2")).toBe("10");
    expect(result("3x4")).toBe("12");
    expect(result("0.1+0.2")).toBe("0.3");
  });

  it("handles percent like the Calculator tool", () => {
    expect(result("200+10%")).toBe("220");
    expect(result("200 - 25 %")).toBe("150");
    expect(result("50*10%")).toBe("5");
    expect(result("19%")).toBe("0.19");
    // In brackets it is a plain number again.
    expect(result("100+(10%)")).toBe("100.1");
  });

  it("writes the expression nicely", () => {
    expect(evaluateMath("2+3*-4")).toMatchObject({ expression: "2 + 3 × −4", result: "-10" });
    expect(evaluateMath("(1,5+2)/7")).toMatchObject({ expression: "(1.5 + 2) ÷ 7", result: "0.5" });
  });

  it("leaves searches, plain numbers and tasks alone", () => {
    for (const q of ["", "pizza", "5", "-3", "t 5", "+ 5 Brötchen", "+5", "2 Pizzen"]) {
      expect(evaluateMath(q), q).toBeNull();
    }
    expect(result("=+5")).toBe("5");
  });

  it("explains incomplete or impossible input", () => {
    expect(evaluateMath("2+")).toEqual({ kind: "invalid", hint: "Rechnung zu Ende tippen" });
    expect(evaluateMath("(2+3")).toEqual({ kind: "invalid", hint: "Klammer schließen" });
    expect(evaluateMath("2+3)")).toEqual({ kind: "invalid", hint: "Klammer passt nicht" });
    expect(evaluateMath("1/0")).toEqual({ kind: "invalid", hint: "Durch 0 teilen geht nicht" });
    expect(evaluateMath("1.000,5+1")?.kind).toBe("invalid");
    expect(evaluateMath("10^400")).toEqual({ kind: "invalid", hint: "Ergebnis zu groß" });
  });
});
