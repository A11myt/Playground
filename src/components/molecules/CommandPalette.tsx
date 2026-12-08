"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { moveSelection, searchEntries, type PaletteEntry } from "@/lib/commandPalette";

export interface PaletteCommand extends PaletteEntry {
  run: () => void;
  /** Shown greyed out (e.g. a quick entry that is not complete yet). */
  disabled?: boolean;
  /** Recently used: marked with a small "zuletzt". */
  recent?: boolean;
}

/** Examples shown while the input is empty; a tap puts them in the input. */
const EXAMPLES = [
  { text: "t 5 Tee", hint: "Timer" },
  { text: "+ Milch @morgen", hint: "Aufgabe" },
  { text: "19,90*3", hint: "Rechnen" },
];

/**
 * Command palette (Strg+K, "/" or the search button in the navbar): type a
 * few letters, ↑/↓ to choose, Enter to run. Built on <dialog> like
 * "Meine Daten", so focus stays inside and Esc closes it.
 */
export default function CommandPalette({
  open,
  onClose,
  commands,
  quick,
  onRun,
}: {
  open: boolean;
  onClose: () => void;
  commands: PaletteCommand[];
  /** Turns the typed line into commands (`t 5 Tee`, `+ Milch`, `2+3`), shown first. */
  quick?: (query: string) => PaletteCommand[];
  /** Called before a command runs (e.g. to remember it as recently used). */
  onRun?: (command: PaletteCommand) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setQuery("");
      setSelected(0);
      dialog.showModal();
      input.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const results = useMemo(() => {
    return [...(quick?.(query) ?? []), ...searchEntries(commands, query)];
  }, [commands, query, quick]);
  const active = Math.min(selected, Math.max(results.length - 1, 0));

  // Keep the chosen row visible while moving with the arrow keys.
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (command: PaletteCommand | undefined) => {
    if (!command || command.disabled) return;
    onRun?.(command);
    onClose();
    command.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Keys typed here must not flip tools (ToolPager listens on window).
    e.stopPropagation();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setSelected(moveSelection(active, e.key === "ArrowDown" ? 1 : -1, results.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(results[active]);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      onClose(); // the shortcut toggles
    }
  };

  const optionId = (i: number) => `palette-option-${i}`;

  return (
    <dialog
      ref={ref}
      aria-label="Befehlspalette"
      data-command-palette
      onClose={onClose}
      onKeyDown={onKeyDown}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // click on the backdrop
      }}
      className="mx-auto mb-auto mt-[12dvh] w-[min(34rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-light-200 bg-snow-50 p-0 text-light-900 shadow-xl backdrop:bg-night-300/60 dark:border-night-100 dark:bg-night-200 dark:text-snow-50"
    >
      <div className="flex items-center gap-2 border-b border-light-200 px-4 dark:border-night-100">
        <SearchIcon />
        <input
          ref={input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(0);
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={results.length ? optionId(active) : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          placeholder="Tool oder Befehl suchen …"
          className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-light-400 dark:placeholder:text-snow-300/70"
        />
        <kbd className="touch:hidden rounded border border-light-200 px-1.5 py-0.5 font-mono text-[11px] text-light-400 dark:border-night-100 dark:text-snow-300">
          Esc
        </kbd>
        <button
          type="button"
          onClick={onClose}
          aria-label="Schließen"
          className="hidden h-10 w-10 items-center justify-center rounded-full text-light-500 touch:flex dark:text-snow-300"
        >
          ✕
        </button>
      </div>

      <ul id="palette-results" ref={list} role="listbox" aria-label="Treffer" className="max-h-[min(24rem,55dvh)] overflow-auto p-2">
        {results.map((command, i) => (
          <li
            key={command.id}
            id={optionId(i)}
            data-index={i}
            role="option"
            aria-selected={i === active}
            aria-disabled={command.disabled || undefined}
            onMouseMove={() => i !== active && setSelected(i)}
            onClick={() => run(command)}
            className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 ${command.disabled ? "cursor-default opacity-60" : "cursor-pointer"} ${
              i === active && !command.disabled ? "bg-futureOrange-500/10 text-futureOrange-600 dark:bg-futureOrange-500/20 dark:text-futureOrange-500" : ""
            }`}
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="truncate text-sm font-semibold">{command.title}</span>
                {command.recent && query.trim() === "" && (
                  <span className="shrink-0 text-[11px] font-normal text-light-400 dark:text-snow-300/80">zuletzt</span>
                )}
              </span>
              {command.hint && <span className="block truncate text-xs text-light-500 dark:text-snow-300">{command.hint}</span>}
            </span>
            {command.badge && (
              <span className="shrink-0 rounded border border-light-200 px-1.5 py-0.5 font-mono text-[11px] text-light-400 dark:border-night-100 dark:text-snow-300">
                {command.badge}
              </span>
            )}
          </li>
        ))}
        {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-light-500 dark:text-snow-300">Nichts gefunden.</li>}
      </ul>

      {query.trim() === "" && (
        <div data-palette-examples className="flex flex-wrap items-center gap-x-1.5 gap-y-1 border-t border-light-200 px-4 py-2 text-xs text-light-500 dark:border-night-100 dark:text-snow-300">
          <span>Tipp:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example.text}
              type="button"
              title={example.hint}
              onClick={() => {
                setQuery(example.text);
                setSelected(0);
                input.current?.focus();
              }}
              className="min-h-[32px] rounded-md border border-light-200 px-2 font-mono text-light-700 transition-colors hover:border-futureOrange-500 hover:text-futureOrange-600 touch:min-h-[40px] dark:border-night-100 dark:text-snow-100"
            >
              {example.text}
            </button>
          ))}
        </div>
      )}

      <div className="touch:hidden flex gap-4 border-t border-light-200 px-4 py-2 text-[11px] text-light-400 dark:border-night-100 dark:text-snow-300">
        <span>↑↓ auswählen</span>
        <span>Enter ausführen</span>
        <span>Strg+K schließen</span>
      </div>
    </dialog>
  );
}

export function SearchIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
