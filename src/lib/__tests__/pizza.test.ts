import { describe, expect, it } from "vitest";
import { EMPTY_PIZZA, PIZZA_COUNT_MAX, clampCount, comparePizzas, parseStoredOffers, pizzaArea, pizzaMetrics, type PizzaOffer } from "../pizza";

const round = (price: number, diameter: number, count = 1): PizzaOffer => ({ ...EMPTY_PIZZA, price, diameter, count });
const rect = (price: number, length: number, width: number, count = 1): PizzaOffer => ({ ...EMPTY_PIZZA, shape: "rect", price, length, width, count });

describe("pizzaArea", () => {
  it("uses the diameter for round pizzas", () => {
    expect(pizzaArea(round(10, 20))).toBeCloseTo(314.159, 2);
  });

  it("uses length × width for Blechpizza and ignores the diameter", () => {
    expect(pizzaArea({ ...rect(10, 40, 30), diameter: 99 })).toBe(1200);
    expect(pizzaArea(rect(10, 40, 0))).toBe(0);
  });
});

describe("pizzaMetrics", () => {
  it("computes area and price per cm² for one pizza", () => {
    const m = pizzaMetrics(round(10, 20));
    expect(m.area).toBeCloseTo(314.159, 2);
    expect(m.totalArea).toBeCloseTo(314.159, 2);
    expect(m.totalPrice).toBe(10);
    expect(m.pricePerArea).toBeCloseTo(0.03183, 4);
  });

  it("multiplies area and price by the count", () => {
    const m = pizzaMetrics(round(8, 26, 2));
    expect(m.totalArea).toBeCloseTo(2 * Math.PI * 13 * 13, 6);
    expect(m.totalPrice).toBe(16);
    expect(m.pricePerArea).toBeCloseTo(pizzaMetrics(round(8, 26)).pricePerArea, 10);
  });

  it("returns zeros instead of NaN/Infinity for an empty pizza", () => {
    expect(pizzaMetrics(round(10, 0))).toEqual({ area: 0, totalArea: 0, totalPrice: 10, pricePerArea: 0 });
  });
});

describe("clampCount", () => {
  it("keeps the count between 1 and the maximum", () => {
    expect(clampCount(0)).toBe(1);
    expect(clampCount(-3)).toBe(1);
    expect(clampCount(2.6)).toBe(3);
    expect(clampCount(999)).toBe(PIZZA_COUNT_MAX);
    expect(clampCount(NaN)).toBe(1);
  });
});

describe("comparePizzas", () => {
  it("returns null until both offers are complete", () => {
    expect(comparePizzas(round(10, 30), round(0, 40))).toBeNull();
    expect(comparePizzas(round(10, 0), round(12, 40))).toBeNull();
    expect(comparePizzas(round(10, 30), rect(12, 40, 0))).toBeNull();
  });

  it("shows the saving of the larger pizza regardless of input order", () => {
    // 40 cm has 16/9 the area of 30 cm → fair price 10 * 16/9 = 17.78 €
    const a = comparePizzas(round(10, 30), round(15, 40))!;
    const b = comparePizzas(round(15, 40), round(10, 30))!;
    expect(a.larger).toBe(1);
    expect(b.larger).toBe(0);
    expect({ ...a, larger: 0 }).toEqual({ ...b, larger: 0 });
    expect(a.fairPriceOfLarger).toBeCloseTo(17.78, 2);
    expect(a.moneySaved).toBeCloseTo(2.78, 2);
    expect(a.discountPercentage).toBeCloseTo(15.6, 1);
    expect(a.extraAreaPercentage).toBeCloseTo(77.8, 1);
  });

  it("reports a negative saving when the larger pizza is overpriced", () => {
    const r = comparePizzas(round(10, 30), round(20, 32))!;
    expect(r.moneySaved).toBeLessThan(0);
  });

  it("compares two small pizzas against one large one", () => {
    // 2 × 26 cm = 1061.9 cm² for 16 €, 1 × 40 cm = 1256.6 cm² for 15 €
    const r = comparePizzas(round(8, 26, 2), round(15, 40))!;
    expect(r.larger).toBe(1);
    expect(r.fairPriceOfLarger).toBeCloseTo(16 * (1600 / 1352), 6);
    expect(r.moneySaved).toBeGreaterThan(3);
  });

  it("compares a Blechpizza with round ones", () => {
    // 60 × 40 = 2400 cm² for 24 € (1 ct/cm²) vs 3 × 30 cm ≈ 2120.6 cm² for 27 €
    const r = comparePizzas(rect(24, 60, 40), round(9, 30, 3))!;
    expect(r.larger).toBe(0);
    expect(r.fairPriceOfLarger).toBeCloseTo((27 / (3 * Math.PI * 225)) * 2400, 6);
    expect(r.moneySaved).toBeGreaterThan(0);
  });

  it("treats equal areas as a tie on price", () => {
    const r = comparePizzas(round(10, 30), round(10, 30))!;
    expect(r.extraAreaPercentage).toBe(0);
    expect(r.moneySaved).toBeCloseTo(0, 10);
  });
});

describe("parseStoredOffers", () => {
  it("round-trips two offers", () => {
    const offers: [PizzaOffer, PizzaOffer] = [round(8, 26, 2), rect(24, 60, 40)];
    expect(parseStoredOffers(JSON.stringify(offers))).toEqual(offers);
  });

  it("rejects missing or broken data", () => {
    expect(parseStoredOffers(null)).toBeNull();
    expect(parseStoredOffers("")).toBeNull();
    expect(parseStoredOffers("{nope")).toBeNull();
    expect(parseStoredOffers("[1]")).toBeNull();
    expect(parseStoredOffers('{"a":1}')).toBeNull();
  });

  it("repairs bad fields instead of failing", () => {
    const [a, b] = parseStoredOffers(JSON.stringify([{ price: -5, count: 0, shape: "hexagon", diameter: "30" }, null]))!;
    expect(a).toEqual(EMPTY_PIZZA);
    expect(b).toEqual(EMPTY_PIZZA);
  });
});
