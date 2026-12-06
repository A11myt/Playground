export type PizzaShape = "round" | "rect";

/** One side of the comparison: `count` pizzas of the same size at `price` € each. */
export interface PizzaOffer {
  /** € per pizza. */
  price: number;
  /** Number of pizzas, at least 1. */
  count: number;
  shape: PizzaShape;
  /** cm, used when shape is "round". */
  diameter: number;
  /** cm, used when shape is "rect" (Blechpizza). */
  length: number;
  /** cm, used when shape is "rect". */
  width: number;
}

export interface PizzaMetrics {
  /** cm² of a single pizza. */
  area: number;
  /** cm² of all pizzas together. */
  totalArea: number;
  /** € for all pizzas together. */
  totalPrice: number;
  /** € per cm², 0 when the offer has no area yet. */
  pricePerArea: number;
}

export interface PizzaComparison {
  /** 0 or 1: the offer with more total area (on a tie: the second one). */
  larger: 0 | 1;
  /** How much more area the larger offer has, in percent of the smaller one. */
  extraAreaPercentage: number;
  /** What the larger offer would cost at the smaller offer's price per cm². */
  fairPriceOfLarger: number;
  /** Positive: the larger offer is the better deal by this many €. */
  moneySaved: number;
  /** moneySaved relative to fairPriceOfLarger, in percent. */
  discountPercentage: number;
}

export const PIZZA_COUNT_MAX = 20;
export const PIZZA_STORAGE_KEY = "pizzaCalc.offers";

export const EMPTY_PIZZA: PizzaOffer = { price: 0, count: 1, shape: "round", diameter: 0, length: 0, width: 0 };

export function clampCount(count: number): number {
  if (!Number.isFinite(count)) return 1;
  return Math.min(PIZZA_COUNT_MAX, Math.max(1, Math.round(count)));
}

/** Area of a single pizza in cm², 0 while a size is missing. */
export function pizzaArea(offer: Pick<PizzaOffer, "shape" | "diameter" | "length" | "width">): number {
  if (offer.shape === "rect") return offer.length > 0 && offer.width > 0 ? offer.length * offer.width : 0;
  const radius = offer.diameter > 0 ? offer.diameter / 2 : 0;
  return Math.PI * radius * radius;
}

export function pizzaMetrics(offer: PizzaOffer): PizzaMetrics {
  const area = pizzaArea(offer);
  const count = clampCount(offer.count);
  const totalArea = area * count;
  const totalPrice = Math.max(0, offer.price) * count;
  return { area, totalArea, totalPrice, pricePerArea: totalArea > 0 ? totalPrice / totalArea : 0 };
}

/** Returns null until both offers have a price and a size. */
export function comparePizzas(a: PizzaOffer, b: PizzaOffer): PizzaComparison | null {
  const ma = pizzaMetrics(a);
  const mb = pizzaMetrics(b);
  if (ma.totalPrice <= 0 || mb.totalPrice <= 0 || ma.totalArea <= 0 || mb.totalArea <= 0) return null;
  const larger: 0 | 1 = ma.totalArea > mb.totalArea ? 0 : 1;
  const [small, large] = larger === 1 ? [ma, mb] : [mb, ma];
  const fairPriceOfLarger = small.pricePerArea * large.totalArea;
  const moneySaved = fairPriceOfLarger - large.totalPrice;
  return {
    larger,
    extraAreaPercentage: (large.totalArea / small.totalArea - 1) * 100,
    fairPriceOfLarger,
    moneySaved,
    discountPercentage: (moneySaved / fairPriceOfLarger) * 100,
  };
}

function nonNegative(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function parseOffer(raw: unknown): PizzaOffer {
  if (!raw || typeof raw !== "object") return { ...EMPTY_PIZZA };
  const o = raw as Record<string, unknown>;
  return {
    price: nonNegative(o.price),
    count: clampCount(typeof o.count === "number" ? o.count : 1),
    shape: o.shape === "rect" ? "rect" : "round",
    diameter: nonNegative(o.diameter),
    length: nonNegative(o.length),
    width: nonNegative(o.width),
  };
}

/** Both offers from localStorage, or null if nothing (usable) is stored. */
export function parseStoredOffers(raw: string | null): [PizzaOffer, PizzaOffer] | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data) || data.length !== 2) return null;
    return [parseOffer(data[0]), parseOffer(data[1])];
  } catch {
    return null;
  }
}
