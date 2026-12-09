"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Menu from "@/components/atomics/radialMenu";
import TextCutter from "@/components/molecules/TextCutter";
import PrioList from "@/components/atomics/PrioList";
import Dictionary from "@/components/molecules/Dictionary";
import { IModal } from "@/components/interfaces/Interfaces";
import Calculator from "@/components/atomics/Calculator";
import Navbar from "@/app/navbar";
import ToolPager from "@/components/molecules/ToolPager";
import ScrollAnimation from "@/components/atomics/ScrollAnimation";
import Colors from "@/components/atomics/Colors";
import PizzaCalc from "@/tools/PizzaCalc";
import WeatherApp from "@/tools/WeatherApp";
import Timer from "@/tools/Timer";
import DataDialog from "@/components/molecules/DataDialog";
import CommandPalette, { type PaletteCommand } from "@/components/molecules/CommandPalette";
import { PALETTE_RECENT_KEY, isPaletteShortcut, parseRecent, rememberRecent, withRecentFirst } from "@/lib/commandPalette";
import { contentEntries, type ContentEntry } from "@/lib/paletteContent";
import { sendTimerCommand } from "@/components/utils/timerBridge";
import { notifyStorageChange } from "@/components/utils/useStorageChange";
import { WEATHER_STORAGE_KEY } from "@/lib/weather";
import { formatDuration } from "@/lib/timer";
import { parseQuickEntry } from "@/lib/quickEntry";
import { evaluateMath } from "@/lib/paletteMath";
import { CALC_HISTORY_KEY, parseHistory, prependHistory } from "@/lib/calculatorHistory";
import { sendCalculatorRecall } from "@/components/utils/calculatorBridge";
import { copyText } from "@/components/utils/copyText";
import { PRIO_STORAGE_KEY, DEFAULT_PRIO_ITEMS, dueLabel, localIsoDate, nextPrioId, parsePrioItems, serializePrioItems } from "@/lib/prioList";
import { keyForTool } from "@/lib/shortcuts";
import { LAST_BACKUP_KEY, needsBackupReminder, parseLastBackup, readStoredValues } from "@/lib/backup";
import { useStorageChange } from "@/components/utils/useStorageChange";
import { hashForTool, toolFromHash } from "@/lib/deepLink";
import { transferFromHash } from "@/lib/transfer";
import { DARK_QUERY, THEME_STORAGE_KEY, applyTheme, isDarkTheme, readStoredTheme, storeTheme } from "@/lib/theme";

// Rendered by ToolPager itself (see `isOverview` below) — never mounted directly.
const NoComponent = () => null;

const modalConfigs = [
  { number: 1, name: "Übersicht", keywords: ["start", "home", "inhalt", "alle tools", "overview"], Component: NoComponent, bgColor: "#f66000", modalDate: { year: "2024", month: "May", day: "7th" }, isOverview: true },
  { number: 2, name: "Text Cutter", keywords: ["json", "leerzeichen", "whitespace", "kompakt", "minify", "trim"], Component: TextCutter, bgColor: "#000000", modalDate: { year: "2024", month: "May", day: "7th" }, description: "Entfernt Leerzeichen außerhalb von Anführungszeichen." },
  { number: 3, name: "Prio List", keywords: ["aufgaben", "todo", "liste", "tasks", "erledigen", "faellig"], Component: PrioList, bgColor: "#f66000", modalDate: { year: "2024", month: "May", day: "7th" }, description: "Mini-Aufgabenliste mit Prioritäten." },
  { number: 4, name: "Radial Menu", keywords: ["kreis", "kontextmenue", "animation", "menu"], Component: Menu, bgColor: "#f66000", modalDate: { year: "2024", month: "May", day: "7th" }, description: "Interaktives Kreis-Kontextmenü." },
  { number: 5, name: "Calculator", keywords: ["rechner", "taschenrechner", "rechnen", "mathe", "prozent"], Component: Calculator, bgColor: "#ffffff", modalDate: { year: "2024", month: "May", day: "7th" }, description: "Taschenrechner mit Kettenrechnung und Tastatursteuerung." },
  { number: 6, name: "Pizza Calc", keywords: ["pizza", "preis", "flaeche", "vergleich", "angebot", "blech"], Component: PizzaCalc, bgColor: "#ffffff", modalDate: { year: "2024", month: "May", day: "8th" }, description: "Vergleicht zwei Angebote nach Preis pro Fläche, auch mehrere Pizzen oder Blech." },
  { number: 7, name: "Scroll Animation", keywords: ["scroll", "einblenden", "css", "view timeline"], Component: ScrollAnimation, bgColor: "#ffffff", modalDate: { year: "2024", month: "June", day: "20th" }, description: "Fade-in-Effekte beim Scrollen." },
  { number: 8, name: "Colors", keywords: ["farben", "palette", "tailwind", "nord", "farbe"], Component: Colors, bgColor: "#ffffff", modalDate: { year: "2024", month: "June", day: "21st" }, description: "Die komplette Farbpalette, Klick kopiert die Klasse." },
  { number: 9, name: "Weather", keywords: ["wetter", "vorhersage", "temperatur", "regen", "ort"], Component: WeatherApp, bgColor: "#ffffff", modalDate: { year: "2026", month: "December", day: "5th" }, description: "Aktuelles Wetter und 7-Tage-Vorhersage für einen Ort." },
  { number: 10, name: "Timer", keywords: ["countdown", "stoppuhr", "wecker", "alarm", "pomodoro", "intervall", "tabata", "eieruhr"], Component: Timer, bgColor: "#ffffff", modalDate: { year: "2026", month: "December", day: "5th" }, description: "Countdown mit Alarm und Stoppuhr mit Runden." }
];

const toolNumber = (Component: React.ComponentType) => modalConfigs.find((t) => t.Component === Component)?.number ?? 1;
const PRIO_TOOL = toolNumber(PrioList);
const WEATHER_TOOL = toolNumber(WeatherApp);
const TIMER_TOOL = toolNumber(Timer);
const CALC_TOOL = toolNumber(Calculator);

export default function Home() {
  const [modals, setModals] = useState<IModal[]>([]);
  const [currentModal, setCurrentModal] = useState<number>(1);

  // Deep links: `/#calculator` or `/#5` opens a tool directly, and the hash
  // follows the current tool so the address bar can be copied and shared.
  const hashSynced = useRef(false);
  const [dataOpen, setDataOpen] = useState(false);
  const [incoming, setIncoming] = useState<string | null>(null);
  const [remindBackup, setRemindBackup] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // What the tools have stored (templates, places, tasks), read on opening.
  const [content, setContent] = useState<ContentEntry[]>([]);
  // Ids of the last used entries, shown first while the input is empty.
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    if (!paletteOpen) return;
    setContent(contentEntries(localStorage, new Date()));
    try {
      setRecent(parseRecent(localStorage.getItem(PALETTE_RECENT_KEY)));
    } catch {
      setRecent([]); // storage blocked
    }
  }, [paletteOpen]);
  const rememberCommand = (command: PaletteCommand) => {
    // Typed lines (timer, task, calculation) are one-offs, not worth keeping.
    if (command.id.startsWith("quick")) return;
    const next = rememberRecent(recent, command.id);
    setRecent(next);
    try {
      localStorage.setItem(PALETTE_RECENT_KEY, JSON.stringify(next));
    } catch {
      // storage blocked: just no "recently used"
    }
  };

  // Short confirmation after a palette command that keeps you where you are.
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timeout);
  }, [toast]);

  // Strg+K / ⌘K anywhere, "/" while not typing: open the command palette.
  // While a dialog is open it handles its own keys (and stops them).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const typing = !!target && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);
      if (!isPaletteShortcut(e, typing)) return;
      e.preventDefault();
      setPaletteOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Reminder dot on "Meine Daten" when the last backup is old. Checked on load,
  // after the dialog closes and when another tab makes a backup.
  const checkBackupReminder = () => {
    try {
      const last = parseLastBackup(localStorage.getItem(LAST_BACKUP_KEY));
      setRemindBackup(needsBackupReminder(last, new Date(), Object.keys(readStoredValues(localStorage)).length > 0));
    } catch {
      setRemindBackup(false); // storage blocked
    }
  };
  useEffect(checkBackupReminder, [dataOpen]);
  useStorageChange([LAST_BACKUP_KEY], checkBackupReminder);

  useEffect(() => {
    const applyHash = () => {
      // Transfer link from "Meine Daten" (`#daten=…`): open the dialog with a
      // preview and drop the data from the address bar, so a reload or a
      // bookmark does not carry it along.
      const payload = transferFromHash(window.location.hash);
      if (payload !== null) {
        const { pathname, search } = window.location;
        window.history.replaceState(null, "", `${pathname}${search}`);
        setIncoming(payload);
        setDataOpen(true);
        return;
      }
      const fromHash = toolFromHash(window.location.hash, modalConfigs);
      if (fromHash !== null) setCurrentModal(fromHash);
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  useEffect(() => {
    // Skip the very first run, otherwise the initial page 1 would wipe the
    // hash before the effect above has applied it.
    if (!hashSynced.current) {
      hashSynced.current = true;
      return;
    }
    const hash = hashForTool(currentModal, modalConfigs);
    if (hash === window.location.hash) return;
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", `${pathname}${search}${hash}`);
  }, [currentModal]);

  const [isDarkMode, setIsDarkMode] = useState(false);

  // The button stores an explicit choice, which then wins over the system.
  const toggleDarkMode = () => {
    const next = !isDarkMode;
    storeTheme(next ? "dark" : "light");
    applyTheme(next);
    setIsDarkMode(next);
  };

  // The class itself is already set by the theme script in layout.tsx;
  // sync the toggle icon here. Without a stored choice the page follows the
  // system setting live (e.g. the phone switching to dark in the evening).
  useEffect(() => {
    setIsDarkMode(document.documentElement.classList.contains("dark"));
    const media = window.matchMedia(DARK_QUERY);
    const onSystemChange = () => {
      const dark = isDarkTheme(readStoredTheme(), media.matches);
      applyTheme(dark);
      setIsDarkMode(dark);
    };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, []);

  // Theme restored from a backup, reset, or switched in another tab.
  useStorageChange([THEME_STORAGE_KEY], () => {
    const dark = isDarkTheme(readStoredTheme(), window.matchMedia(DARK_QUERY).matches);
    applyTheme(dark);
    setIsDarkMode(dark);
  });


  const runContent = (action: ContentEntry["action"]) => {
    switch (action.kind) {
      case "timer-start":
        startTimer(action.duration, action.label);
        return;
      case "timer-show":
        sendTimerCommand({ type: "show", id: action.id });
        setCurrentModal(TIMER_TOOL);
        return;
      case "weather":
        try {
          localStorage.setItem(WEATHER_STORAGE_KEY, JSON.stringify(action.place));
        } catch {
          // storage blocked: the tool still opens
        }
        notifyStorageChange([WEATHER_STORAGE_KEY]);
        setCurrentModal(WEATHER_TOOL);
        return;
      case "task":
        setCurrentModal(PRIO_TOOL);
        return;
    }
  };

  const startTimer = (duration: number, label: string) => {
    const ok = sendTimerCommand({ type: "start", duration, label });
    const name = label || formatDuration(duration);
    setToast(
      ok ? `⏳ ${name} läuft (${formatDuration(duration)})` : ok === false ? "Alle 8 Timer sind belegt." : "Der Timer ist noch nicht bereit."
    );
  };

  // `2+3*4`: result first (Enter copies it and keeps it in the Calculator
  // history), then "continue in the Calculator".
  const mathCommands = (query: string): PaletteCommand[] => {
    const math = evaluateMath(query);
    if (!math) return [];
    if (math.kind === "invalid") {
      return [{ id: "quick", title: "Rechnung unvollständig", hint: math.hint, badge: "=", disabled: true, run: () => {} }];
    }
    const remember = () => {
      try {
        const history = parseHistory(localStorage.getItem(CALC_HISTORY_KEY));
        localStorage.setItem(CALC_HISTORY_KEY, JSON.stringify(prependHistory(history, { expression: math.expression, result: math.result })));
        notifyStorageChange([CALC_HISTORY_KEY]);
      } catch {
        // storage blocked: the result is still copied/shown
      }
    };
    return [
      {
        id: "quick",
        title: `${math.expression} = ${math.result}`,
        hint: "Enter kopiert das Ergebnis, es landet auch im Calculator-Verlauf",
        badge: "=",
        run: () => {
          remember();
          void copyText(math.result).then((ok) => setToast(ok ? `📋 ${math.result} kopiert` : `= ${math.result} (Kopieren ging nicht)`));
        },
      },
      {
        id: "quick:calculator",
        title: `Im Calculator weiterrechnen mit ${math.result}`,
        hint: "Öffnet den Calculator mit dem Ergebnis",
        badge: String(CALC_TOOL),
        run: () => {
          remember();
          sendCalculatorRecall(math.result);
          setCurrentModal(CALC_TOOL);
        },
      },
    ];
  };

  // Quick entry: `t 2:30 Tee` starts a timer, `+ Milch !hoch @morgen` adds a task.
  const quickCommand = (query: string): PaletteCommand[] => {
    const now = new Date();
    const entry = parseQuickEntry(query, now);
    if (!entry) return mathCommands(query);
    if (entry.kind === "invalid") {
      return [{ id: "quick", title: "Schnelleingabe unvollständig", hint: entry.hint, badge: "↵", disabled: true, run: () => {} }];
    }
    if (entry.kind === "timer") {
      const name = entry.label ? `${entry.label} · ` : "";
      return [{
        id: "quick",
        title: `Timer starten: ${name}${formatDuration(entry.duration)}`,
        hint: "Läuft im Hintergrund, du bleibst hier",
        badge: "↵",
        run: () => startTimer(entry.duration, entry.label),
      }];
    }
    const prio = { 3: "Hoch", 2: "Mittel", 1: "Niedrig" }[entry.priority];
    const due = entry.due ? ` · ${dueLabel(entry.due, localIsoDate(now)).text}` : "";
    return [{
      id: "quick",
      title: `Aufgabe anlegen: ${entry.text}`,
      hint: `Prio List · ${prio}${due}`,
      badge: "↵",
      run: () => {
        try {
          const items = parsePrioItems(localStorage.getItem(PRIO_STORAGE_KEY)) ?? DEFAULT_PRIO_ITEMS;
          const item = { id: nextPrioId(items), text: entry.text, priority: entry.priority, done: false, ...(entry.due ? { due: entry.due } : {}) };
          localStorage.setItem(PRIO_STORAGE_KEY, serializePrioItems([...items, item]));
          notifyStorageChange([PRIO_STORAGE_KEY]);
          setToast(`✓ Aufgabe „${entry.text}“ angelegt`);
        } catch {
          setToast("Aufgabe konnte nicht gespeichert werden.");
        }
      },
    }];
  };

  const commands = useMemo<PaletteCommand[]>(
    () => [
      // Running countdowns first, then recently used, tools and actions, then the rest.
      ...content.filter((e) => e.action.kind === "timer-show").map((e) => ({ ...e, run: () => runContent(e.action) })),
      ...withRecentFirst<PaletteCommand>([
        ...modalConfigs.map((tool) => ({
          id: `tool:${tool.number}`,
          title: tool.name,
          hint: tool.isOverview ? "Alle Tools auf einen Blick" : tool.description,
          keywords: tool.keywords,
          badge: keyForTool(tool.number) ?? String(tool.number),
          run: () => setCurrentModal(tool.number),
        })),
        {
          id: "action:theme",
          title: isDarkMode ? "Helles Farbschema" : "Dunkles Farbschema",
          hint: "Farbschema wechseln",
          keywords: ["dark mode", "light mode", "hell", "dunkel", "nacht", "theme", "farbschema"],
          badge: "Aktion",
          run: toggleDarkMode,
        },
        {
          id: "action:data",
          title: "Meine Daten",
          hint: "Sichern, wiederherstellen, aufs Handy mitnehmen, zurücksetzen",
          keywords: ["backup", "sicherung", "export", "import", "qr", "handy", "daten", "zuruecksetzen"],
          badge: "Aktion",
          run: () => setDataOpen(true),
        },
        ...content.filter((e) => e.action.kind !== "timer-show").map((e) => ({ ...e, run: () => runContent(e.action) })),
      ], recent),
    ],
    // toggleDarkMode and runContent only use state setters and isDarkMode
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isDarkMode, content, recent]
  );

  useEffect(() => {
    modalConfigs.forEach((modalConfig) => {
      addButton(modalConfig);
    });
  }, []);

  const addButton = (modalConfig: { number: number; name: string; Component: React.ComponentType; bgColor: string }) => {
    setModals((prevModals) => {
      if (prevModals.some((modal) => modal.name === modalConfig.name)) {
        return prevModals;
      }
      return [...prevModals, modalConfig];
    });
  };

  return (
    <div className="flex flex-col w-full h-full">
      <div className="relative h-full w-full overflow-hidden bg-snow-100 dark:bg-night-300">
        <Navbar color="" pages={modals.length} onClick={() => setCurrentModal(1)} toggleDarkMode={toggleDarkMode} isDarkMode={isDarkMode} onOpenData={() => setDataOpen(true)} onOpenPalette={() => setPaletteOpen(true)} remindBackup={remindBackup} />
        <div className="flex h-[calc(100%-55px)] w-full flex-col sm:flex-row">
          <div className="w-full shrink-0 sm:h-full sm:w-56">
            <Dictionary activeModal={currentModal} modals={modals} openModal={setCurrentModal} />
          </div>
          <div className="flex h-full min-h-0 w-full flex-1">
            <ToolPager tools={modalConfigs} current={currentModal} onChange={setCurrentModal} />
          </div>
        </div>
      </div>
      {toast && (
        <div role="status" data-palette-toast className="pointer-events-none fixed inset-x-0 top-[calc(55px+env(safe-area-inset-top)+0.75rem)] z-40 flex justify-center px-3">
          <div className="rounded-full bg-night-300 px-4 py-2 text-sm font-semibold text-snow-50 shadow-lg dark:bg-snow-50 dark:text-night-300">{toast}</div>
        </div>
      )}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} quick={quickCommand} onRun={rememberCommand} />
      <DataDialog
        open={dataOpen}
        incoming={incoming}
        onClose={() => {
          setDataOpen(false);
          setIncoming(null);
        }}
      />
    </div>
  );
}
