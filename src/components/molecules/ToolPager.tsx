import React, { useCallback, useEffect, useRef } from "react";
import Modal from "@/app/Modal";
import Overview from "@/components/molecules/Overview";
import { detectSwipe, scrolledDuring, type ScrollSnapshot } from "@/lib/swipe";
import { toolForKey } from "@/lib/shortcuts";

export interface IToolPage {
  number: number;
  name: string;
  Component: React.ComponentType;
  bgColor: string;
  modalDate: { year: string; month: string; day: string };
  description?: string;
  isOverview?: boolean;
}

/** True if an element between target and boundary can still scroll in the wheel direction. */
export function canScrollInside(target: HTMLElement | null, boundary: HTMLElement, deltaY: number): boolean {
  for (let el = target; el && el !== boundary; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if (overflowY !== "auto" && overflowY !== "scroll") continue;
    if (el.scrollHeight <= el.clientHeight) continue;
    if (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    if (deltaY < 0 && el.scrollTop > 0) return true;
  }
  return false;
}

/** Scrollable elements from target up to boundary (exclusive). */
function scrollAncestors(target: HTMLElement | null, boundary: HTMLElement): HTMLElement[] {
  const result: HTMLElement[] = [];
  for (let el = target; el && el !== boundary; el = el.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(el);
    const scrollY = (overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight;
    const scrollX = (overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth;
    if (scrollY || scrollX) result.push(el);
  }
  return result;
}

const snapshot = (els: HTMLElement[]): ScrollSnapshot => els.map((el) => [el.scrollTop, el.scrollLeft] as const);

/** Swipes that start in form fields (text selection, sliders) or opt-out areas never flip pages. */
function isSwipeExempt(target: HTMLElement | null): boolean {
  return !!target?.closest("input, textarea, select, [contenteditable=true], [data-no-swipe]");
}

/** Keys that flip one page; arrows left/right too, matching the horizontal swipe. */
const PAGE_KEYS: Record<string, 1 | -1> = {
  ArrowDown: 1,
  ArrowRight: 1,
  PageDown: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
  PageUp: -1,
};

interface TouchStart {
  x: number;
  y: number;
  time: number;
  scrollers: HTMLElement[];
  before: ScrollSnapshot;
}

export default function ToolPager({
  tools,
  current,
  onChange,
}: {
  tools: IToolPage[];
  current: number;
  onChange: (next: number) => void;
}) {
  // Locks wheel input for the duration of the slide transition so a single
  // scroll gesture advances exactly one page instead of skipping several.
  const isAnimating = useRef(false);

  useEffect(() => {
    isAnimating.current = true;
    const timeout = setTimeout(() => {
      isAnimating.current = false;
    }, 500);
    return () => clearTimeout(timeout);
  }, [current]);

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.min(Math.max(next, 1), tools.length);
      if (clamped !== current) onChange(clamped);
    },
    [current, tools.length, onChange]
  );

  const handleWheel = (e: React.WheelEvent) => {
    if (isAnimating.current) return;
    // Let tools with their own scroll area (Scroll Animation, long lists)
    // scroll first; only flip the page once they hit the top/bottom.
    if (canScrollInside(e.target as HTMLElement, e.currentTarget as HTMLElement, e.deltaY)) return;
    if (e.deltaY > 20) goTo(current + 1);
    else if (e.deltaY < -20) goTo(current - 1);
  };

  const currentTool = tools.find((t) => t.number === current);

  // Touch: swipe up/left = next tool, down/right = previous. A gesture that
  // scrolled something inside the tool (long list, Colors, Scroll Animation)
  // only scrolls; the page flips on the next swipe once the area is at its end.
  const touchStart = useRef<TouchStart | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (e.touches.length !== 1 || isSwipeExempt(target)) {
      touchStart.current = null;
      return;
    }
    const touch = e.touches[0];
    const scrollers = scrollAncestors(target, e.currentTarget as HTMLElement);
    touchStart.current = { x: touch.clientX, y: touch.clientY, time: e.timeStamp, scrollers, before: snapshot(scrollers) };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || e.touches.length > 0 || isAnimating.current) return;
    if (scrolledDuring(start.before, snapshot(start.scrollers))) return;

    const touch = e.changedTouches[0];
    const swipe = detectSwipe({ dx: touch.clientX - start.x, dy: touch.clientY - start.y, dt: e.timeStamp - start.time });
    if (!swipe) return;
    // Nothing scrolled, but an inner area could still scroll that way (e.g.
    // the browser did not get to it): let the user scroll it first.
    if (swipe.axis === "y" && canScrollInside(e.target as HTMLElement, e.currentTarget as HTMLElement, swipe.step)) return;
    goTo(current + swipe.step);
  };

  // A second finger (pinch zoom) cancels the swipe.
  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length > 1) touchStart.current = null;
  };

  // Number-key shortcuts (1-9, 0 = tool 10) jump straight to a page, matching
  // the numbers shown in the sidebar and the overview page. Ignored while the
  // user is typing into a tool's own input/textarea/select.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // A tool used the key itself (e.g. ↑/↓ on the Prio List drag handle).
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        !!target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);
      if (isTyping) return;

      if (e.altKey || e.ctrlKey || e.metaKey) return;

      const pressed = toolForKey(e.key, tools.length);
      if (pressed !== null) {
        goTo(pressed);
        return;
      }

      // Arrow/Page keys flip pages like the wheel; a focused scroll area
      // inside a tool gets to scroll first. Home/End jump to the ends.
      const step = PAGE_KEYS[e.key];
      if (step !== undefined) {
        if (isAnimating.current) return;
        const vertical = e.key !== "ArrowLeft" && e.key !== "ArrowRight";
        if (vertical && target && canScrollInside(target, document.body, step)) return;
        e.preventDefault();
        goTo(current + step);
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        goTo(e.key === "Home" ? 1 : tools.length);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tools.length, goTo, current]);

  return (
    <div
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => (touchStart.current = null)}
      className="relative w-full h-full overflow-hidden"
    >
      {tools.map((tool) => (
        <div
          key={tool.number}
          aria-hidden={tool.number !== current}
          // Off-screen pages must not be reachable with Tab either.
          {...(tool.number !== current ? { inert: "" } : {})}
          className="absolute inset-0 transition-transform duration-500 ease-in-out"
          style={{ transform: `translateY(${(tool.number - current) * 100}%)` }}
        >
          <Modal
            number={tool.number}
            name={tool.name}
            bgColor={tool.bgColor}
            date={tool.modalDate}
            hasNext={tool.number === current && tool.number < tools.length}
            onNext={() => goTo(current + 1)}
            hasPrev={tool.number === current && tool.number > 1}
            onPrev={() => goTo(current - 1)}
            total={tools.length}
          >
            {tool.isOverview ? (
              <Overview
                tools={tools.filter((t) => !t.isOverview)}
                onNavigate={goTo}
              />
            ) : (
              <tool.Component />
            )}
          </Modal>
        </div>
      ))}
      {/* Announces the page change for screen readers (swipe, keys, buttons). */}
      <p data-page-announcer className="sr-only" aria-live="polite" aria-atomic="true">
        {currentTool ? `${currentTool.name}, Tool ${currentTool.number} von ${tools.length}` : ""}
      </p>
    </div>
  );
}
