import React from "react";

export default function Modal({
  number,
  name,
  children,
  bgColor,
  date,
  hasNext,
  onNext,
}: {
  number: number;
  name: string;
  children: React.ReactNode;
  bgColor?: string;
  date: { year: string; month: string; day: string };
  hasNext?: boolean;
  onNext?: () => void;
}) {
  return (
    <div className="flex h-full w-full flex-col gap-4 p-4 sm:p-8">
      <div className="flex min-h-0 flex-1 overflow-auto rounded-2xl border border-light-200 bg-snow-50 shadow-sm dark:border-night-100 dark:bg-night-200">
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
          <span className="hidden shrink-0 text-xs text-light-500 dark:text-night-50 sm:inline">
            {date.month} {date.day} {date.year}
          </span>
          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              className="ml-2 flex min-w-0 items-center gap-1 truncate text-xs text-light-400 transition-colors hover:text-futureOrange-500 dark:text-night-50"
            >
              <span className="truncate touch:hidden">Weiter scrollen für mehr</span>
              <span className="hidden truncate touch:inline">Wischen für mehr</span>
              <svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                <path d="M4 7l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
        </div>
        <span className="shrink-0 rounded-full bg-light-100 px-2 py-0.5 font-mono text-xs font-bold text-light-700 dark:bg-night-100 dark:text-snow-100">
          {number}
        </span>
      </div>
    </div>
  );
}
