import React, { useReducer } from "react";
import { CalculatorAction, Operator, calculatorReducer, initialCalculatorState } from "@/lib/calculator";

const OPERATOR_LABEL: Record<Operator, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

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
};

export default function Calculator() {
  const [state, dispatch] = useReducer(calculatorReducer, initialCalculatorState);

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
            {state.stored !== null && state.operator ? `${state.stored} ${OPERATOR_LABEL[state.operator]}` : ""}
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
          <PadButton label="0" variant="number" className="col-span-2" onClick={digit("0")} />
          <PadButton label="," variant="number" onClick={digit(".")} />
          <PadButton label="=" variant="operator" onClick={() => dispatch({ type: "equals" })} />
        </div>
      </div>
      <p className="text-xs text-light-500 dark:text-snow-200 touch:hidden">
        In den Rechner klicken, dann geht auch die Tastatur: 0–9 , + − * / Enter Esc ⌫
      </p>
    </div>
  );
}

function PadButton({
  label,
  onClick,
  variant = "function",
  active = false,
  className = "",
}: {
  label: string;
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
    <button type="button" onClick={onClick} className={`h-11 rounded-lg text-lg font-bold transition-colors ${styles} ${className}`}>
      {label}
    </button>
  );
}
