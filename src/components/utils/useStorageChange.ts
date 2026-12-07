"use client";
import { useEffect, useRef } from "react";

/**
 * Live updates for stored tool data. Two sources:
 * - this tab: code that writes storage behind a tool's back (restore from a
 *   backup, reset in "Meine Daten") calls `notifyStorageChange(keys)`;
 * - other tabs/windows: the browser's `storage` event.
 * Tools re-read their keys in `onChange`. Writing the same value back does
 * not fire `storage` again, so tabs do not ping-pong.
 */
export const STORAGE_CHANGE_EVENT = "playground:storage";

export function notifyStorageChange(keys: readonly string[]): void {
  window.dispatchEvent(new CustomEvent<readonly string[]>(STORAGE_CHANGE_EVENT, { detail: keys }));
}

export function useStorageChange(keys: readonly string[], onChange: () => void): void {
  const callback = useRef(onChange);
  callback.current = onChange;
  const keyList = keys.join("\n");

  useEffect(() => {
    const watched = keyList.split("\n");
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea !== null && e.storageArea !== window.localStorage) return;
      // key null = localStorage.clear() in another tab
      if (e.key === null || watched.includes(e.key)) callback.current();
    };
    const onLocal = (e: Event) => {
      const changed = (e as CustomEvent<readonly string[]>).detail ?? [];
      if (changed.some((k) => watched.includes(k))) callback.current();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(STORAGE_CHANGE_EVENT, onLocal);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(STORAGE_CHANGE_EVENT, onLocal);
    };
  }, [keyList]);
}
