import { describe, expect, it } from "vitest";
import { comparePizzas, pizzaMetrics } from "../pizza";

describe("pizzaMetrics", () => {
  it("computes radius, area and price per cm²", () => {
    const m = pizzaMetrics(10, 20);
    expect(m.radius).toBe(10);
    expect(m.area).toBeCloseTo(314.159, 2);
    expect(m.pricePerArea).toBeCloseTo(0.03183, 4);
  });

  it("returns zeros instead of NaN/Infinity for an empty pizza", () => {
    expect(pizzaMetrics(10, 0)).toEqual({ radius: 0, area: 0, pricePerArea: 0 });
  });
});

describe("comparePizzas", () => {
  it("returns null until both pizzas are complete", () => {
    expect(comparePizzas({ price: 10, diameter: 30 }, { price: 0, diameter: 40 })).toBeNull();
    expect(comparePizzas({ price: 10, diameter: 0 }, { price: 12, diameter: 40 })).toBeNull();
  });

  it("shows the saving of the larger pizza regardless of input order", () => {
    // 40 cm has 16/9 the area of 30 cm → fair price 10 * 16/9 = 17.78 €
    const a = comparePizzas({ price: 10, diameter: 30 }, { price: 15, diameter: 40 });
    const b = comparePizzas({ price: 15, diameter: 40 }, { price: 10, diameter: 30 });
    expect(a).toEqual(b);
    expect(a!.fairPriceOfLarger).toBeCloseTo(17.78, 2);
    expect(a!.moneySaved).toBeCloseTo(2.78, 2);
    expect(a!.discountPercentage).toBeCloseTo(15.6, 1);
  });

  it("reports a negative saving when the larger pizza is overpriced", () => {
    const r = comparePizzas({ price: 10, diameter: 30 }, { price: 20, diameter: 32 });
    expect(r!.moneySaved).toBeLessThan(0);
  });
});
