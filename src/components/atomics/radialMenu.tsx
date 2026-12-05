import React, { useEffect, useState } from "react";

const ITEMS = ["Copy", "Paste", "Edit", "Delete", "Share", "Save", "Print", "Settings"];
// Ring radius and box size scale down on narrow phones (a 280 px box plus
// card padding does not fit a 320 px screen). The radius is a CSS length so
// the layout needs no resize listener: each item is moved by
// `calc(var(--radial-r) * cos)`.
const RADIUS = "min(100px, 26vw)";

export default function Menu() {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    const timeout = setTimeout(() => setSelected(null), 2500);
    return () => clearTimeout(timeout);
  }, [selected]);

  const onSelect = (item: string) => {
    setSelected(item);
    setIsOpen(false);
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-6">
      <div
        className="relative flex h-[min(280px,72vw)] w-[min(280px,72vw)] items-center justify-center"
        style={{ "--radial-r": RADIUS } as React.CSSProperties}
      >
        {ITEMS.map((item, index) => {
          const angle = (index / ITEMS.length) * 2 * Math.PI - Math.PI / 2;
          const cos = isOpen ? Math.cos(angle).toFixed(4) : 0;
          const sin = isOpen ? Math.sin(angle).toFixed(4) : 0;
          return (
            <button
              key={item}
              type="button"
              tabIndex={isOpen ? 0 : -1}
              onClick={() => onSelect(item)}
              className="absolute flex h-14 w-14 items-center justify-center rounded-full border border-light-200 bg-snow-50 text-xs font-medium text-light-700 shadow-sm transition-all duration-300 ease-out hover:border-futureOrange-500 hover:text-futureOrange-500 dark:border-night-100 dark:bg-night-100 dark:text-snow-100"
              style={{
                transform: `translate(calc(var(--radial-r) * ${cos}), calc(var(--radial-r) * ${sin})) scale(${isOpen ? 1 : 0.5})`,
                opacity: isOpen ? 1 : 0,
                pointerEvents: isOpen ? "auto" : "none",
              }}
            >
              {item}
            </button>
          );
        })}

        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Menü schließen" : "Menü öffnen"}
          onClick={() => setIsOpen((open) => !open)}
          className={`z-10 flex h-16 w-16 items-center justify-center rounded-full text-2xl font-light shadow-md transition-all duration-300 ${isOpen
            ? "rotate-45 bg-futureOrange-500 text-white"
            : "bg-light-900 text-white hover:bg-futureOrange-500 dark:bg-snow-50 dark:text-night-300"
            }`}
        >
          +
        </button>
      </div>

      <p className="h-4 text-sm text-light-500 dark:text-snow-300">
        {selected ? (
          `Ausgewählt: ${selected}`
        ) : (
          <>
            <span className="touch:hidden">Klicke</span>
            <span className="hidden touch:inline">Tippe</span> auf das Plus, um das Menü zu öffnen
          </>
        )}
      </p>
    </div>
  );
}
