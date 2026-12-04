export interface PizzaMetrics {
  radius: number;
  area: number;
  /** € per cm², 0 when the pizza has no area yet. */
  pricePerArea: number;
}

export interface PizzaComparison {
  /** What the larger pizza would cost at the smaller pizza's price per cm². */
  fairPriceOfLarger: number;
  /** Positive: the larger pizza is the better deal by this many €. */
  moneySaved: number;
  /** moneySaved relative to fairPriceOfLarger, in percent. */
  discountPercentage: number;
}

export function pizzaMetrics(price: number, diameter: number): PizzaMetrics {
  const radius = diameter > 0 ? diameter / 2 : 0;
  const area = Math.PI * radius * radius;
  return { radius, area, pricePerArea: area > 0 ? price / area : 0 };
}

/** Returns null until both pizzas have a price and a diameter. */
export function comparePizzas(
  a: { price: number; diameter: number },
  b: { price: number; diameter: number }
): PizzaComparison | null {
  if (a.price <= 0 || b.price <= 0 || a.diameter <= 0 || b.diameter <= 0) return null;
  const [small, large] = a.diameter <= b.diameter ? [a, b] : [b, a];
  const smallMetrics = pizzaMetrics(small.price, small.diameter);
  const largeMetrics = pizzaMetrics(large.price, large.diameter);
  const fairPriceOfLarger = smallMetrics.pricePerArea * largeMetrics.area;
  const moneySaved = fairPriceOfLarger - large.price;
  return { fairPriceOfLarger, moneySaved, discountPercentage: (moneySaved / fairPriceOfLarger) * 100 };
}
