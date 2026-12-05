import React from "react";
import { keyForTool } from "@/lib/shortcuts";

export interface IOverviewEntry {
  number: number;
  name: string;
  description?: string;
}

export default function Overview({
  tools,
  onNavigate,
}: {
  tools: IOverviewEntry[];
  onNavigate: (number: number) => void;
}) {
  return (
    <div className="flex h-full w-full flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold text-light-900 dark:text-snow-50">Inhaltsverzeichnis</h2>
        <p className="mt-1 text-sm text-light-500 dark:text-snow-300">
          <span className="touch:hidden">
            Klicke eine Kachel an oder drücke die passende Zifferntaste, um direkt dorthin zu springen.
          </span>
          <span className="hidden touch:inline">Tippe eine Kachel an, um direkt dorthin zu springen.</span>
        </p>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-auto sm:grid-cols-2">
        {tools.map((tool) => (
          <button
            key={tool.number}
            type="button"
            onClick={() => onNavigate(tool.number)}
            className="group flex items-start gap-3 rounded-xl border border-light-200 bg-white p-4 text-left transition-colors hover:border-futureOrange-500 dark:border-night-100 dark:bg-night-300"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-100 font-mono text-sm font-bold text-light-700 group-hover:bg-futureOrange-500 group-hover:text-white dark:bg-night-100 dark:text-snow-100">
              {tool.number}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-light-900 group-hover:text-futureOrange-500 dark:text-snow-50">
                {tool.name}
              </span>
              {tool.description && (
                <span className="mt-0.5 block truncate text-xs text-light-500 dark:text-snow-300">
                  {tool.description}
                </span>
              )}
            </span>
            {keyForTool(tool.number) && (
              <kbd className="ml-auto shrink-0 touch:hidden rounded border border-light-200 px-1.5 py-0.5 font-mono text-[11px] text-light-400 dark:border-night-100 dark:text-snow-300">
                {keyForTool(tool.number)}
              </kbd>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
