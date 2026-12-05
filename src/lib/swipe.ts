/**
 * Swipe recognition for paging between tools on touch screens.
 * Pure logic so it can be unit-tested; the DOM side lives in ToolPager.
 *
 * Direction mapping (pages are stacked vertically, like the mouse wheel):
 *   finger up    (dy < 0) → next tool
 *   finger down  (dy > 0) → previous tool
 *   finger left  (dx < 0) → next tool
 *   finger right (dx > 0) → previous tool
 */

export interface SwipeGesture {
  /** Finger movement in px from touchstart to touchend (screen coordinates). */
  dx: number;
  dy: number;
  /** Duration in ms. */
  dt: number;
}

export interface SwipeOptions {
  /** A slow drag must travel at least this far (px). */
  minDistance: number;
  /** A quick flick may be shorter, down to this distance (px)… */
  minFlickDistance: number;
  /** …if it is at least this fast (px/ms). */
  minFlickVelocity: number;
  /** The main axis must be this many times longer than the other one. */
  axisRatio: number;
  /** Gestures longer than this (ms) are treated as "drag and look", not a swipe. */
  maxDuration: number;
}

export const DEFAULT_SWIPE_OPTIONS: SwipeOptions = {
  minDistance: 60,
  minFlickDistance: 25,
  minFlickVelocity: 0.4,
  axisRatio: 1.5,
  maxDuration: 1000,
};

export type SwipeAxis = "x" | "y";

export interface Swipe {
  axis: SwipeAxis;
  /** +1 = next tool, -1 = previous tool. */
  step: 1 | -1;
}

/** Classifies a finished touch gesture; null if it was a tap, a diagonal smear or too slow. */
export function detectSwipe(gesture: SwipeGesture, options: Partial<SwipeOptions> = {}): Swipe | null {
  const o = { ...DEFAULT_SWIPE_OPTIONS, ...options };
  const { dx, dy, dt } = gesture;
  if (!(dt > 0) || dt > o.maxDuration) return null;

  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const axis: SwipeAxis = ay >= ax ? "y" : "x";
  const major = axis === "y" ? ay : ax;
  const minor = axis === "y" ? ax : ay;
  if (major === 0 || major < minor * o.axisRatio) return null;

  const velocity = major / dt;
  const farEnough = major >= o.minDistance;
  const flick = major >= o.minFlickDistance && velocity >= o.minFlickVelocity;
  if (!farEnough && !flick) return null;

  const delta = axis === "y" ? dy : dx;
  return { axis, step: delta < 0 ? 1 : -1 };
}

/** Scroll offsets of the scrollable elements a gesture started in, to tell "scrolled a list" from "swiped". */
export type ScrollSnapshot = ReadonlyArray<readonly [number, number]>;

/** True if any of the snapshotted scroll areas moved during the gesture. */
export function scrolledDuring(before: ScrollSnapshot, after: ScrollSnapshot): boolean {
  if (before.length !== after.length) return true;
  return before.some(([top, left], i) => Math.abs(after[i][0] - top) > 1 || Math.abs(after[i][1] - left) > 1);
}
