import React, { useEffect, useRef, useState } from "react";
import { useStorageChange } from "@/components/utils/useStorageChange";
import {
  DEFAULT_PRIO_ITEMS,
  PRIO_STORAGE_KEY,
  cyclePriority,
  movePrioItem,
  movePrioItemTo,
  nextPriority,
  removePrioItems,
  restorePrioItems,
  renamePrioItem,
  nextPrioId,
  parsePrioItems,
  serializePrioItems,
  sortPrioItems,
  countOverdue,
  dueLabel,
  localIsoDate,
  parseDueDate,
  setPrioDue,
  type DueTone,
  type Priority,
  type PrioItem,
  type RemovedPrioItems,
} from "@/lib/prioList";

/** How long the "Rückgängig" bar stays after deleting (ms). */
const UNDO_MS = 6000;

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

const DUE_STYLE: Record<DueTone, string> = {
  overdue: "font-semibold text-aurora-50 dark:text-aurora-100",
  today: "font-semibold text-futureOrange-600 dark:text-futureOrange-500",
  soon: "text-light-700 dark:text-snow-100",
  later: "text-light-500 dark:text-snow-300",
};

const FIELD_STYLE =
  "rounded-md border border-light-200 bg-white text-sm text-light-900 focus:border-futureOrange-500 focus:outline-none touch:text-base dark:border-night-100 dark:bg-night-300 dark:text-snow-50 dark:[color-scheme:dark]";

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

  // Restored from a backup, reset, or changed in another tab.
  useStorageChange([PRIO_STORAGE_KEY], () => setItems(readStoredItems() ?? DEFAULT_PRIO_ITEMS));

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
  const [due, setDue] = useState("");

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    const validDue = parseDueDate(due);
    setItems((prev) => [
      ...prev,
      { id: nextPrioId(prev), text: trimmed, priority, done: false, ...(validDue ? { due: validDue } : {}) },
    ]);
    setText("");
    setDue("");
  };

  const toggleDone = (id: number) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  };

  // Deleting (✕ or "Erledigte löschen") is instant, with a short "Rückgängig"
  // bar afterwards. A new deletion replaces the previous undo.
  const [undo, setUndo] = useState<{ removed: RemovedPrioItems; label: string } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timeout);
  }, [undo]);

  const removeWhere = (predicate: (item: PrioItem) => boolean, label: (count: number, first: PrioItem) => string) => {
    const { items: rest, removed } = removePrioItems(items, predicate);
    if (removed.entries.length === 0) return;
    setItems(rest);
    setUndo({ removed, label: label(removed.entries.length, removed.entries[0].item) });
  };

  const removeItem = (id: number) => removeWhere((item) => item.id === id, (_, first) => `„${first.text}“ gelöscht`);

  const clearDone = () =>
    removeWhere(
      (item) => item.done,
      (count) => (count === 1 ? "1 erledigte Aufgabe gelöscht" : `${count} erledigte Aufgaben gelöscht`)
    );

  const undoRemove = () => {
    if (!undo) return;
    setItems((prev) => restorePrioItems(prev, undo.removed));
    setUndo(null);
  };

  // Reordering within a priority: drag the ⠿ handle (mouse or finger) or
  // focus it and press ↑/↓. Moving re-inserts the row's DOM node, which can
  // drop the focus, so the handle is focused again after each keyboard move.
  const listRef = useRef<HTMLUListElement>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [refocusId, setRefocusId] = useState<number | null>(null);

  useEffect(() => {
    if (refocusId === null) return;
    listRef.current?.querySelector<HTMLElement>(`[data-prio-handle="${refocusId}"]`)?.focus();
    setRefocusId(null);
  }, [refocusId, items]);

  const handleDragMove = (e: React.PointerEvent) => {
    if (draggingId === null) return;
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-prio-id]");
    if (!row || !listRef.current?.contains(row)) return;
    const targetId = Number(row.dataset.prioId);
    if (targetId !== draggingId) setItems((prev) => movePrioItemTo(prev, draggingId, targetId));
  };

  const endDrag = () => setDraggingId(null);

  // Inline edit: tap the text to rename and set/clear the due date. Enter or
  // leaving the edit area saves, Esc cancels both.
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [draftDue, setDraftDue] = useState("");

  const startEdit = (item: PrioItem) => {
    setEditingId(item.id);
    setDraft(item.text);
    setDraftDue(item.due ?? "");
  };

  const commitEdit = () => {
    if (editingId === null) return;
    const id = editingId;
    setItems((prev) => setPrioDue(renamePrioItem(prev, id, draft), id, draftDue));
    setEditingId(null);
  };

  const editKeys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setEditingId(null);
    }
  };

  // Computed per render; the server only ever renders the defaults (no dates).
  const today = localIsoDate(new Date());
  const sortedItems = sortPrioItems(items);
  const openCount = items.filter((item) => !item.done).length;
  const doneCount = items.length - openCount;
  const overdueCount = countOverdue(items, today);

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
        <input
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
          aria-label="Fällig am (optional)"
          title="Fällig am (optional)"
          className={`min-h-[40px] flex-1 px-2 sm:flex-none ${FIELD_STYLE} ${due ? "" : "text-light-400 dark:text-snow-300"}`}
        />
        <button
          type="submit"
          className="min-h-[40px] flex-1 shrink-0 rounded-md bg-futureOrange-500 px-4 py-2 text-sm sm:flex-none font-semibold text-white transition-colors hover:bg-futureOrange-600"
        >
          Hinzufügen
        </button>
      </form>

      <div className="flex min-h-[24px] items-center justify-between gap-2 text-xs text-light-500 dark:text-snow-300">
        <p>
          {openCount} offen · {doneCount} erledigt
          {overdueCount > 0 && (
            <span className={DUE_STYLE.overdue}> · {overdueCount} überfällig</span>
          )}
        </p>
        {doneCount > 0 && (
          <button
            type="button"
            onClick={clearDone}
            className="-my-2 min-h-[40px] px-1 font-semibold text-futureOrange-600 transition-colors hover:text-futureOrange-500 dark:text-futureOrange-500"
          >
            Erledigte löschen
          </button>
        )}
      </div>

      <ul ref={listRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto">
        {sortedItems.map((item) => (
          <li
            key={item.id}
            data-prio-id={item.id}
            className={`flex items-center gap-3 rounded-md border bg-white py-2 pl-2 pr-3 transition-shadow dark:bg-night-300 ${draggingId === item.id
              ? "border-futureOrange-500 shadow-lg"
              : "border-light-200 dark:border-night-100"
              }`}
          >
            {/* data-no-swipe + touch-none: dragging the handle never flips the tool or scrolls. */}
            <button
              type="button"
              data-no-swipe
              data-prio-handle={item.id}
              aria-label={`„${item.text}“ verschieben (Pfeiltaste hoch/runter)`}
              title="Ziehen oder ↑/↓, um innerhalb der Priorität umzusortieren"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingId(item.id);
              }}
              onPointerMove={handleDragMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onLostPointerCapture={endDrag}
              onKeyDown={(e) => {
                const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
                if (!step) return;
                // Keep the arrow keys away from the tool pager (they flip pages).
                e.preventDefault();
                e.stopPropagation();
                setItems((prev) => movePrioItem(prev, item.id, step));
                setRefocusId(item.id);
              }}
              className={`-my-2.5 -ml-2 -mr-3 flex h-10 w-10 shrink-0 touch-none select-none items-center justify-center text-light-400 transition-colors hover:text-light-700 dark:text-snow-300 dark:hover:text-snow-50 pointer-fine:m-0 pointer-fine:-mr-1 pointer-fine:h-6 pointer-fine:w-6 ${draggingId === item.id ? "cursor-grabbing" : "cursor-grab"}`}
            >
              <span aria-hidden="true">⠿</span>
            </button>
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
            {editingId === item.id ? (
              // Saves when the focus leaves the whole edit area, so moving
              // from the text to the date field keeps editing.
              <div
                className="-my-1 flex min-w-0 flex-1 flex-col gap-1 touch:-my-1"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) commitEdit();
                }}
              >
                <input
                  type="text"
                  value={draft}
                  autoFocus
                  aria-label="Aufgabe umbenennen"
                  enterKeyHint="done"
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={editKeys}
                  className="min-w-0 rounded border touch:min-h-[40px] border-futureOrange-500 bg-white px-2 py-1 text-sm text-light-900 focus:outline-none touch:text-base dark:bg-night-200 dark:text-snow-50"
                />
                <div className="flex min-w-0 items-center gap-1">
                  <input
                    type="date"
                    value={draftDue}
                    aria-label="Fällig am"
                    onChange={(e) => setDraftDue(e.target.value)}
                    onKeyDown={editKeys}
                    className={`min-w-0 flex-1 px-2 py-1 touch:min-h-[40px] ${FIELD_STYLE} ${draftDue ? "" : "text-light-400 dark:text-snow-300"}`}
                  />
                  {draftDue && (
                    <button
                      type="button"
                      // Keep the focus in the edit area (Safari does not focus
                      // buttons on click, which would save before the click).
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setDraftDue("")}
                      aria-label="Datum entfernen"
                      title="Datum entfernen"
                      className="flex h-10 w-10 shrink-0 items-center justify-center text-light-400 transition-colors hover:text-futureOrange-500 dark:text-snow-300 pointer-fine:h-6 pointer-fine:w-6"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                title="Antippen zum Umbenennen oder für ein Fälligkeitsdatum"
                data-prio-text
                onClick={() => startEdit(item)}
                className="-my-2.5 flex min-h-[40px] min-w-0 flex-1 flex-col justify-center text-left text-sm pointer-fine:my-0 pointer-fine:min-h-0"
              >
                <span
                  className={`block w-full truncate ${item.done ? "text-light-400 line-through dark:text-snow-300" : "text-light-900 dark:text-snow-50"}`}
                >
                  {item.text}
                </span>
                {item.due && (() => {
                  const label = dueLabel(item.due, today);
                  return (
                    <span
                      data-prio-due
                      className={`block w-full truncate text-xs ${item.done ? "text-light-400 dark:text-snow-300" : DUE_STYLE[label.tone]}`}
                    >
                      📅 {label.text}
                    </span>
                  );
                })()}
              </button>
            )}
            {/* While editing, text and date get the whole row (phones are narrow). */}
            {editingId !== item.id && (
              <>
                <button
                  type="button"
                  aria-label={`Priorität ${PRIORITY_LABEL[item.priority]}, ändern zu ${PRIORITY_LABEL[nextPriority(item.priority)]}`}
                  onClick={() => setItems((prev) => cyclePriority(prev, item.id))}
                  className="group -my-2.5 flex h-10 min-w-[40px] shrink-0 items-center justify-center pointer-fine:my-0 pointer-fine:h-auto"
                >
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition-opacity group-hover:opacity-80 ${PRIORITY_STYLE[item.priority]}`}>
                    {PRIORITY_LABEL[item.priority]}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Aufgabe löschen"
                  onClick={() => removeItem(item.id)}
                  className="-my-2.5 -mr-2 flex h-10 w-10 shrink-0 items-center justify-center text-light-400 transition-colors hover:text-futureOrange-500 dark:text-snow-300 pointer-fine:m-0 pointer-fine:h-auto pointer-fine:w-auto"
                >
                  ✕
                </button>
              </>
            )}
          </li>
        ))}
        {sortedItems.length === 0 && !undo && (
          <li className="py-6 text-center text-sm text-light-400 dark:text-snow-300">
            Keine Aufgaben — leg oben eine an.
          </li>
        )}
      </ul>

      {undo && (
        <div
          role="status"
          className="-mt-2 flex shrink-0 items-center justify-between gap-3 rounded-md bg-night-300 py-1 pl-3 pr-1 text-sm text-snow-50 dark:bg-snow-50 dark:text-light-900"
        >
          <span className="min-w-0 truncate">{undo.label}</span>
          <button
            type="button"
            onClick={undoRemove}
            className="min-h-[40px] shrink-0 rounded px-3 font-semibold text-futureOrange-500 transition-colors hover:opacity-80 dark:text-futureOrange-600"
          >
            Rückgängig
          </button>
        </div>
      )}
    </div>
  );
}
