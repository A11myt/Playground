/**
 * Lets the command palette put a result on the Calculator's display
 * ("Im Calculator weiterrechnen"). The history itself goes through
 * localStorage; the display has no storage, hence this event.
 */
export const CALCULATOR_RECALL_EVENT = "playground:calculator-recall";

export function sendCalculatorRecall(value: string) {
  window.dispatchEvent(new CustomEvent<string>(CALCULATOR_RECALL_EVENT, { detail: value }));
}
