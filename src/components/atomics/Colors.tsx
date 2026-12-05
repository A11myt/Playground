import React, { useEffect, useState } from "react";
import tailwindConfig from "../../../tailwind.config";

type Scale = Record<string, string>;

// Read the palette straight from tailwind.config.ts so this page can never
// drift from what the utility classes actually offer.
const palette = Object.entries(
  (tailwindConfig.theme?.extend?.colors ?? {}) as Record<string, Scale>
);

/** "var(--snow-50)" → "--snow-50" */
function cssVarName(value: string): string | null {
  const match = /^var\((--[^)]+)\)$/.exec(value);
  return match ? match[1] : null;
}

/** The CSS minifier shortens #ee8844 to #e84; show the full form again. */
function expandHex(value: string): string {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value);
  return (short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : value).toLowerCase();
}

export default function Colors() {
  const [resolved, setResolved] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<string | null>(null);

  // Resolve CSS variables to hex once mounted (getComputedStyle is client-only).
  useEffect(() => {
    const style = getComputedStyle(document.documentElement);
    const values: Record<string, string> = {};
    for (const [, scale] of palette) {
      for (const value of Object.values(scale)) {
        const name = cssVarName(value);
        if (name) values[name] = expandHex(style.getPropertyValue(name).trim());
      }
    }
    setResolved(values);
  }, []);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1200);
    } catch {
      // Clipboard API needs a secure context; nothing to do otherwise.
    }
  };

  return (
    <div className="flex h-full w-full flex-col gap-5 overflow-auto">
      <p className="text-xs text-light-500 dark:text-snow-200">
        Alle Farben aus <code>tailwind.config.ts</code>. <span className="touch:hidden">Klick</span><span className="hidden touch:inline">Tippen</span> auf ein Feld kopiert die Tailwind-Klasse.
      </p>
      {palette.map(([name, scale]) => (
        <section key={name} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-light-900 dark:text-snow-50">{name}</h3>
          <div className="flex flex-row flex-wrap gap-2">
            {Object.entries(scale).map(([step, value]) => {
              const className = `${name}-${step}`;
              const varName = cssVarName(value);
              const hex = varName ? resolved[varName] : value;
              return (
                <button
                  key={step}
                  type="button"
                  title={`bg-${className}`}
                  onClick={() => copy(`bg-${className}`)}
                  className="flex w-16 flex-col items-center gap-1 text-[11px] text-light-600 dark:text-snow-100"
                >
                  <span
                    className="h-12 w-12 rounded-lg border border-light-200 shadow-sm transition-transform hover:scale-105 dark:border-night-100"
                    style={{ backgroundColor: value }}
                  />
                  <span className="font-semibold">{copied === `bg-${className}` ? "kopiert" : step}</span>
                  <span className="font-mono text-light-500 dark:text-snow-200">{hex || "–"}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
