import React from "react";
import { SearchIcon } from "@/components/molecules/CommandPalette";

function SunIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
      <path d="M12 2.25a.75.75 0 0 1 .75.75v2.25a.75.75 0 0 1-1.5 0V3a.75.75 0 0 1 .75-.75ZM7.5 12a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM18.894 6.166a.75.75 0 0 0-1.06-1.06l-1.591 1.59a.75.75 0 1 0 1.06 1.061l1.591-1.59ZM21.75 12a.75.75 0 0 1-.75.75h-2.25a.75.75 0 0 1 0-1.5H21a.75.75 0 0 1 .75.75ZM17.834 18.894a.75.75 0 0 0 1.06-1.06l-1.59-1.591a.75.75 0 1 0-1.061 1.06l1.59 1.591ZM12 18a.75.75 0 0 1 .75.75V21a.75.75 0 0 1-1.5 0v-2.25A.75.75 0 0 1 12 18ZM7.758 17.303a.75.75 0 0 0-1.061-1.06l-1.591 1.59a.75.75 0 0 0 1.06 1.061l1.591-1.59ZM6 12a.75.75 0 0 1-.75.75H3a.75.75 0 0 1 0-1.5h2.25A.75.75 0 0 1 6 12ZM6.697 7.757a.75.75 0 0 0 1.06-1.06l-1.59-1.591a.75.75 0 0 0-1.061 1.06l1.59 1.591Z" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
      <path fillRule="evenodd" d="M9.528 1.718a.75.75 0 0 1 .162.819A8.97 8.97 0 0 0 9 6a9 9 0 0 0 9 9 8.97 8.97 0 0 0 3.463-.69.75.75 0 0 1 .981.98 10.503 10.503 0 0 1-9.694 6.46c-5.799 0-10.5-4.7-10.5-10.5 0-4.368 2.667-8.112 6.46-9.694a.75.75 0 0 1 .818.162Z" clipRule="evenodd" />
    </svg>
  );
}

function DataIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
      <ellipse cx="12" cy="5.5" rx="7.5" ry="3" />
      <path d="M4.5 5.5v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-6M4.5 11.5v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-6" />
    </svg>
  );
}

export default function Navbar(props: {
  color: string;
  pages: number;
  onClick: () => void;
  toggleDarkMode: () => void;
  isDarkMode: boolean;
  onOpenData: () => void;
  onOpenPalette: () => void;
  /** Last backup is old: show a small dot on the "Meine Daten" button. */
  remindBackup?: boolean;
}) {
  return (
    <div className="h-[55px] border-b border-light-200 bg-snow-50/80 px-4 backdrop-blur-md dark:border-night-100 dark:bg-night-300/80 sm:px-6">
      <div className={`flex h-full w-full flex-row items-center justify-between ${props.color}`}>
        <button
          type="button"
          onClick={props.onClick}
          className="flex items-baseline gap-2 text-left"
        >
          <span className="text-lg font-bold tracking-tight text-light-950 dark:text-snow-50">
            Jason<span className="text-futureOrange-500">.</span>Playground
          </span>
          <span className="hidden text-xs font-medium text-light-500 dark:text-snow-300 sm:inline">
            Frontend Experiments
          </span>
        </button>

        <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Suchen (Strg+K)"
          title="Tool oder Befehl suchen (Strg+K oder /)"
          onClick={props.onOpenPalette}
          className="flex h-8 items-center gap-2 rounded-full border px-2 touch:h-10 touch:w-10 touch:justify-center touch:px-0 border-light-200 text-light-700 transition-colors hover:border-futureOrange-500 hover:text-futureOrange-500 dark:border-night-100 dark:text-snow-100 sm:px-3"
        >
          <SearchIcon />
          <span className="hidden text-xs font-medium sm:inline touch:hidden">Suchen</span>
          <kbd className="hidden font-mono text-[11px] text-light-400 dark:text-snow-300 sm:inline touch:hidden">Strg K</kbd>
        </button>
        <button
          type="button"
          aria-label={props.remindBackup ? "Meine Daten (Sicherung empfohlen)" : "Meine Daten"}
          title={props.remindBackup ? "Meine Daten: letzte Sicherung ist über einen Monat alt" : "Meine Daten: sichern, wiederherstellen, zurücksetzen"}
          onClick={props.onOpenData}
          className="relative flex h-8 w-8 items-center justify-center rounded-full border touch:h-10 touch:w-10 border-light-200 text-light-700 transition-colors hover:border-futureOrange-500 hover:text-futureOrange-500 dark:border-night-100 dark:text-snow-100"
        >
          <DataIcon />
          {props.remindBackup && (
            <span data-backup-reminder aria-hidden="true" className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-snow-50 bg-futureOrange-500 dark:border-night-300" />
          )}
        </button>
        <button
          type="button"
          aria-label="Farbschema wechseln"
          onClick={() => props.toggleDarkMode()}
          className="flex h-8 w-8 items-center justify-center rounded-full border touch:h-10 touch:w-10 border-light-200 text-light-700 transition-colors hover:border-futureOrange-500 hover:text-futureOrange-500 dark:border-night-100 dark:text-snow-100"
        >
          {props.isDarkMode ? <SunIcon /> : <MoonIcon />}
        </button>
        </div>
      </div>
    </div>
  );
}
