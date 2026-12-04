import React, { useCallback, useEffect, useRef } from "react";
import Modal from "@/app/Modal";
import Overview from "@/components/molecules/Overview";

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

  // Number-key shortcuts (1-9) jump straight to a page, matching the
  // numbers shown in the sidebar and the overview page. Ignored while the
  // user is typing into a tool's own input/textarea/select.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        !!target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);
      if (isTyping) return;

      const pressed = Number(e.key);
      if (Number.isInteger(pressed) && pressed >= 1 && pressed <= tools.length) {
        goTo(pressed);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tools.length, goTo]);

  return (
    <div onWheel={handleWheel} className="relative w-full h-full overflow-hidden">
      {tools.map((tool) => (
        <div
          key={tool.number}
          aria-hidden={tool.number !== current}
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
    </div>
  );
}
