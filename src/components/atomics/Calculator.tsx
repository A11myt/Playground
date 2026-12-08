import React, { useEffect, useReducer, useState } from "react";
import { useStorageChange } from "@/components/utils/useStorageChange";
import { CALCULATOR_RECALL_EVENT } from "@/components/utils/calculatorBridge";
import { CalculatorAction, OPERATOR_LABEL, Operator, formatNumber } from "@/lib/calculator";
import {
  CALC_HISTORY_KEY,
  calculatorWithHistoryReducer,
  entryCalculation,
  historyToText,
  initialCalculatorWithHistory,
  parseHistory,
} from "@/lib/calculatorHistory";

const KEY_ACTIONS: Record<string, CalculatorAction> = {
  "+": { type: "operator", operator: "+" },
  "-": { type: "operator", operator: "-" },
  "*": { type: "operator", operator: "*" },
  "/": { type: "operator", operator: "/" },
  "=": { type: "equals" },
  Enter: { type: "equals" },
  Backspace: { type: "delete" },
  Escape: { type: "clear" },
  "%": { type: "percent" },
  ",": { type: "digit", digit: "." },
  ".": { type: "digit", digit: "." },
  // F9 is ± in the Windows calculator.
  F9: { type: "negate" },
};

export default function Calculator() {
  const [{ calc: state, history }, dispatch] = useReducer(calculatorWithHistoryReducer, initialCalculatorWithHistory);

  // History lives in localStorage; read after mount (pre-rendered page), and
  // only write once it was read so an empty start never wipes it.
  const [loaded, setLoaded] = useState(false);
  const loadHistory = () => {
    try {
      dispatch({ type: "loadHistory", history: parseHistory(localStorage.getItem(CALC_HISTORY_KEY)) });
    } catch {
      // storage blocked
    }
  };
  useEffect(() => {
    loadHistory();
    setLoaded(true);
  }, []);
  // Restored from a backup, reset, changed in another tab or by the palette.
  useStorageChange([CALC_HISTORY_KEY], loadHistory);
  // "Im Calculator weiterrechnen" from the command palette.
  useEffect(() => {
    const onRecall = (e: Event) => dispatch({ type: "recall", value: (e as CustomEvent<string>).detail });
    window.addEventListener(CALCULATOR_RECALL_EVENT, onRecall);
    return () => window.removeEventListener(CALCULATOR_RECALL_EVENT, onRecall);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(CALC_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // quota or blocked storage: history just isn't kept
    }
  }, [history, loaded]);

  // Keyboard input only while focus is inside the calculator: ToolPager keeps
  // every tool mounted, so a window listener would also fire on other pages.
  const onPadKeyDown = (e: React.KeyboardEvent) => {
    const action: CalculatorAction | undefined = /^[0-9]$/.test(e.key)
      ? { type: "digit", digit: e.key }
      : KEY_ACTIONS[e.key];
    if (!action) return;
    e.preventDefault();
    // Digits would otherwise also switch pages in ToolPager.
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    dispatch(action);
  };

  const [copied, setCopied] = useState(false);
  const copyHistory = async () => {
    try {
      await navigator.clipboard.writeText(historyToText(history));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API needs a secure context (https/localhost); ignore otherwise.
    }
  };

  const digit = (d: string) => () => dispatch({ type: "digit", digit: d });
  const op = (o: Operator) => () => dispatch({ type: "operator", operator: o });

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3">
      <div
        tabIndex={0}
        onKeyDown={onPadKeyDown}
        aria-label="Taschenrechner"
        className="flex w-full max-w-xs flex-col gap-3 rounded-2xl border border-light-200 bg-white p-4 shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-futureOrange-500 dark:border-night-100 dark:bg-night-300"
      >
        <div className="flex h-16 flex-col items-end justify-center rounded-lg bg-light-100 px-3 dark:bg-night-200">
          <span className="h-4 font-mono text-xs text-light-500 dark:text-snow-200">
            {state.stored !== null && state.operator ? `${formatNumber(state.stored)} ${OPERATOR_LABEL[state.operator]}` : ""}
          </span>
          <output
            aria-live="polite"
            className={`w-full truncate text-end font-mono text-2xl font-bold ${state.error ? "text-futureOrange-600" : "text-light-900 dark:text-snow-50"}`}
          >
            {state.display}
          </output>
        </div>
        <div className="grid w-full grid-cols-4 gap-2">
          <PadButton label="C" onClick={() => dispatch({ type: "clear" })} />
          <PadButton label="DEL" onClick={() => dispatch({ type: "delete" })} />
          <PadButton label="%" onClick={() => dispatch({ type: "percent" })} />
          <PadButton label={OPERATOR_LABEL["/"]} variant="operator" active={state.operator === "/" && state.overwrite} onClick={op("/")} />
          <PadButton label="7" variant="number" onClick={digit("7")} />
          <PadButton label="8" variant="number" onClick={digit("8")} />
          <PadButton label="9" variant="number" onClick={digit("9")} />
          <PadButton label={OPERATOR_LABEL["*"]} variant="operator" active={state.operator === "*" && state.overwrite} onClick={op("*")} />
          <PadButton label="4" variant="number" onClick={digit("4")} />
          <PadButton label="5" variant="number" onClick={digit("5")} />
          <PadButton label="6" variant="number" onClick={digit("6")} />
          <PadButton label={OPERATOR_LABEL["-"]} variant="operator" active={state.operator === "-" && state.overwrite} onClick={op("-")} />
          <PadButton label="1" variant="number" onClick={digit("1")} />
          <PadButton label="2" variant="number" onClick={digit("2")} />
          <PadButton label="3" variant="number" onClick={digit("3")} />
          <PadButton label={OPERATOR_LABEL["+"]} variant="operator" active={state.operator === "+" && state.overwrite} onClick={op("+")} />
          <PadButton label="±" ariaLabel="Vorzeichen wechseln" onClick={() => dispatch({ type: "negate" })} />
          <PadButton label="0" variant="number" onClick={digit("0")} />
          <PadButton label="," variant="number" onClick={digit(".")} />
          <PadButton label="=" variant="operator" onClick={() => dispatch({ type: "equals" })} />
        </div>
      </div>
      {history.length > 0 && (
        <section aria-label="Verlauf" className="flex w-full max-w-xs flex-col gap-1">
          <div className="flex items-center justify-between text-xs text-light-500 dark:text-snow-200">
            <h3 className="text-xs font-semibold">Verlauf</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copyHistory}
                className="-my-2 min-h-[40px] px-1 font-semibold text-futureOrange-600 transition-colors hover:text-futureOrange-500"
              >
                {copied ? "Kopiert ✓" : "Kopieren"}
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "clearHistory" })}
                className="-my-2 min-h-[40px] px-1 font-semibold text-futureOrange-600 transition-colors hover:text-futureOrange-500"
              >
                Leeren
              </button>
            </div>
          </div>
          <ul className="max-h-28 overflow-auto rounded-lg border border-light-200 bg-white text-sm dark:border-night-100 dark:bg-night-300">
            {history.map((entry, i) => (
              <li key={`${history.length - i}`} className="border-b border-light-100 last:border-b-0 dark:border-night-200">
                <button
                  type="button"
                  title="Ergebnis übernehmen"
                  onClick={() => dispatch({ type: "recall", value: entry.result })}
                  className="flex min-h-[32px] w-full items-center justify-between gap-2 px-3 py-1.5 text-left font-mono transition-colors hover:bg-light-100 touch:min-h-[40px] dark:hover:bg-night-200"
                >
                  <span className="min-w-0 truncate text-light-500 dark:text-snow-200">
                    {entryCalculation(entry)} =
                  </span>
                  <span className="shrink-0 font-bold text-light-900 dark:text-snow-50">{entry.result}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-xs text-light-500 dark:text-snow-200 touch:hidden">
        In den Rechner klicken, dann geht auch die Tastatur: 0–9 , + − * / Enter Esc ⌫ F9 (±)
      </p>
    </div>
  );
}

function PadButton({
  label,
  ariaLabel,
  onClick,
  variant = "function",
  active = false,
  className = "",
}: {
  label: string;
  ariaLabel?: string;
  onClick: () => void;
  variant?: "number" | "operator" | "function";
  active?: boolean;
  className?: string;
}) {
  const styles = {
    number: "bg-light-100 text-light-900 hover:bg-light-200 dark:bg-night-100 dark:text-snow-50 dark:hover:bg-night-50",
    function: "bg-light-200 text-light-700 hover:bg-light-300 dark:bg-night-200 dark:text-snow-100 dark:hover:bg-night-100",
    operator: active
      ? "bg-white text-futureOrange-600 ring-2 ring-futureOrange-500 dark:bg-night-300"
      : "bg-futureOrange-500 text-white hover:bg-futureOrange-600",
  }[variant];
  return (
    <button type="button" aria-label={ariaLabel} onClick={onClick} className={`h-11 rounded-lg text-lg font-bold transition-colors ${styles} ${className}`}>
      {label}
    </button>
  );
}
