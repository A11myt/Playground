import React, { useEffect, useState } from "react";
import {
  DEFAULT_PRIO_ITEMS,
  PRIO_STORAGE_KEY,
  nextPrioId,
  parsePrioItems,
  serializePrioItems,
  sortPrioItems,
  type Priority,
  type PrioItem,
} from "@/lib/prioList";

const PRIORITY_LABEL: Record<Priority, string> = {
  3: "Hoch",
  2: "Mittel",
  1: "Niedrig",
};

const PRIORITY_STYLE: Record<Priority, string> = {
  3: "bg-futureOrange-500 text-white",
  2: "bg-blue-300 text-white",
  1: "bg-light-200 text-light-700 dark:bg-night-100 dark:text-snow-100",
};

function readStoredItems(): PrioItem[] | null {
  try {
    return parsePrioItems(localStorage.getItem(PRIO_STORAGE_KEY));
  } catch {
    return null; // storage blocked (privacy mode etc.)
  }
}

export default function PrioList() {
  const [items, setItems] = useState<PrioItem[]>(DEFAULT_PRIO_ITEMS);
  // Storage is only read after mount (the page is pre-rendered on the
  // server). Until then nothing is written, so the defaults never overwrite
  // a stored list.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const stored = readStoredItems();
    if (stored) setItems(stored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(PRIO_STORAGE_KEY, serializePrioItems(items));
    } catch {
      // Quota or blocked storage: the list still works, just not persisted.
    }
  }, [items, loaded]);
  const [text, setText] = useState("");
  const [priority, setPriority] = useState<Priority>(2);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setItems((prev) => [...prev, { id: nextPrioId(prev), text: trimmed, priority, done: false }]);
    setText("");
  };

  const toggleDone = (id: number) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  };

  const removeItem = (id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const sortedItems = sortPrioItems(items);
  const openCount = items.filter((item) => !item.done).length;

  return (
    <div className="flex h-full w-full flex-col gap-4">
      <form onSubmit={addItem} className="flex flex-wrap gap-2 sm:flex-nowrap">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Neue Aufgabe hinzufügen…"
          enterKeyHint="done"
          className="min-w-0 basis-full rounded-md sm:basis-auto sm:flex-1 touch:py-2.5 touch:text-base border border-light-200 bg-white px-3 py-2 text-sm text-light-900 placeholder:text-light-400 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50 dark:placeholder:text-snow-300"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(Number(e.target.value) as Priority)}
          aria-label="Priorität"
          className="min-h-[40px] flex-1 rounded-md border border-light-200 bg-white px-2 text-sm sm:flex-none touch:text-base text-light-900 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50"
        >
          <option value={3}>Hoch</option>
          <option value={2}>Mittel</option>
          <option value={1}>Niedrig</option>
        </select>
        <button
          type="submit"
          className="min-h-[40px] flex-1 shrink-0 rounded-md bg-futureOrange-500 px-4 py-2 text-sm sm:flex-none font-semibold text-white transition-colors hover:bg-futureOrange-600"
        >
          Hinzufügen
        </button>
      </form>

      <p className="text-xs text-light-500 dark:text-snow-300">
        {openCount} offen · {items.length - openCount} erledigt
      </p>

      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto">
        {sortedItems.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-md border border-light-200 bg-white px-3 py-2 dark:border-night-100 dark:bg-night-300"
          >
            <button
              type="button"
              aria-label={item.done ? "Als offen markieren" : "Als erledigt markieren"}
              onClick={() => toggleDone(item.id)}
              className="-m-2.5 flex h-10 w-10 shrink-0 items-center justify-center pointer-fine:m-0 pointer-fine:h-5 pointer-fine:w-5"
            >
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors ${item.done
                ? "border-futureOrange-500 bg-futureOrange-500 text-white"
                : "border-light-300 text-transparent dark:border-night-50"
                }`}
              >
                ✓
              </span>
            </button>
            <span
              className={`min-w-0 flex-1 truncate text-sm ${item.done ? "text-light-400 line-through dark:text-snow-300" : "text-light-900 dark:text-snow-50"
                }`}
            >
              {item.text}
            </span>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${PRIORITY_STYLE[item.priority]}`}>
              {PRIORITY_LABEL[item.priority]}
            </span>
            <button
              type="button"
              aria-label="Aufgabe löschen"
              onClick={() => removeItem(item.id)}
              className="-my-2.5 -mr-2 flex h-10 w-10 shrink-0 items-center justify-center text-light-400 transition-colors hover:text-futureOrange-500 dark:text-snow-300 pointer-fine:m-0 pointer-fine:h-auto pointer-fine:w-auto"
            >
              ✕
            </button>
          </li>
        ))}
        {sortedItems.length === 0 && (
          <li className="py-6 text-center text-sm text-light-400 dark:text-snow-300">
            Keine Aufgaben — leg oben eine an.
          </li>
        )}
      </ul>
    </div>
  );
}
