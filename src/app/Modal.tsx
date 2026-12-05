import React from "react";

export default function Modal({
  number,
  name,
  children,
  bgColor,
  date,
  hasNext,
  onNext,
  hasPrev,
  onPrev,
  total,
}: {
  number: number;
  name: string;
  children: React.ReactNode;
  bgColor?: string;
  date: { year: string; month: string; day: string };
  hasNext?: boolean;
  onNext?: () => void;
  hasPrev?: boolean;
  onPrev?: () => void;
  /** Number of tools; shows "n / total" and the prev/next buttons when set. */
  total?: number;
}) {
  return (
    <div className="flex h-full w-full flex-col gap-4 p-4 sm:p-8">
      <div data-tool-card className="flex min-h-0 flex-1 overflow-auto rounded-2xl border border-light-200 bg-snow-50 shadow-sm dark:border-night-100 dark:bg-night-200">
        <div className="h-full w-full p-5">
          {children}
        </div>
      </div>

      <div data-tool-footer className="flex w-full items-center justify-between rounded-xl border border-light-200 bg-snow-50/90 px-4 py-3 text-light-700 backdrop-blur-md dark:border-night-100 dark:bg-night-200/90 dark:text-snow-100">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: bgColor || "#f66000" }}
          />
          <span className="shrink-0 text-sm font-semibold">{name}</span>
          <span className="hidden shrink-0 text-xs text-light-500 dark:text-snow-300 sm:inline">
            {date.month} {date.day} {date.year}
          </span>
          {hasNext && (
            <>
              <button
                type="button"
                onClick={onNext}
                className="ml-2 flex min-w-0 items-center gap-1 truncate text-xs text-light-400 transition-colors hover:text-futureOrange-500 dark:text-snow-300 touch:hidden"
              >
                <span className="truncate">Weiter scrollen für mehr</span>
                <svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                  <path d="M4 7l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {/* On phones this is only a hint (too small to tap); the arrow buttons on the right are the targets. */}
              <span className="ml-2 hidden truncate text-xs text-light-400 dark:text-snow-300 touch:inline">Wischen</span>
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {total !== undefined && (
            <PagerButton label="Vorheriges Tool" disabled={!hasPrev} onClick={onPrev}>
              <path d="M4 13l6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </PagerButton>
          )}
          <span className="shrink-0 rounded-full bg-light-100 px-2 py-0.5 font-mono text-xs font-bold text-light-700 dark:bg-night-100 dark:text-snow-100">
            {number}
            {total !== undefined && <span className="font-normal opacity-60"> / {total}</span>}
          </span>
          {total !== undefined && (
            <PagerButton label="Nächstes Tool" disabled={!hasNext} onClick={onNext}>
              <path d="M4 7l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </PagerButton>
          )}
        </div>
      </div>
    </div>
  );
}

/** Round arrow button in the footer; 40 px tap target on phones, smaller with a mouse. */
function PagerButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-full text-light-500 transition-colors hover:bg-light-100 hover:text-futureOrange-500 disabled:pointer-events-none disabled:opacity-30 dark:text-snow-100 dark:hover:bg-night-100 pointer-fine:h-7 pointer-fine:w-7"
    >
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
        {children}
      </svg>
    </button>
  );
}
