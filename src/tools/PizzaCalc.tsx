import React, { useEffect, useState } from "react";
import { useStorageChange } from "@/components/utils/useStorageChange";
import {
    EMPTY_PIZZA,
    PIZZA_COUNT_MAX,
    PIZZA_STORAGE_KEY,
    clampCount,
    comparePizzas,
    parseStoredOffers,
    pizzaMetrics,
    type PizzaOffer,
    type PizzaShape,
} from "@/lib/pizza";

const inputClasses =
    "w-full rounded-md border border-light-200 bg-white py-2 pl-10 pr-2 text-sm touch:text-base text-light-900 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50";

const smallButton =
    "flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-light-200 bg-white text-base font-semibold text-light-700 transition-colors hover:border-futureOrange-500 disabled:opacity-40 dark:border-night-100 dark:bg-night-300 dark:text-snow-100";

const NAMES = ["Pizza 1", "Pizza 2"] as const;

const euro = (value: number) => `${value.toFixed(2)} €`;

function NumberField({ label, unit, placeholder, value, onChange }: { label: string; unit: string; placeholder: string; value: number; onChange: (value: number) => void }) {
    return (
        <label className="relative min-w-0 flex-1">
            <span className="sr-only">{label}</span>
            <input
                className={inputClasses}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                placeholder={placeholder}
                value={value || ""}
                onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
            />
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 transform text-light-400 dark:text-snow-300">{unit}</span>
        </label>
    );
}

function PizzaCard({ title, pizza, onChange }: { title: string; pizza: PizzaOffer; onChange: (next: PizzaOffer) => void }) {
    const metrics = pizzaMetrics(pizza);
    const set = (patch: Partial<PizzaOffer>) => onChange({ ...pizza, ...patch });
    const shapeButton = (shape: PizzaShape, label: string) => (
        <button
            type="button"
            aria-pressed={pizza.shape === shape}
            onClick={() => set({ shape })}
            className={`min-h-[40px] flex-1 rounded-md px-3 text-sm font-semibold transition-colors ${pizza.shape === shape
                ? "bg-white text-futureOrange-600 shadow dark:bg-night-300 dark:text-futureOrange-500"
                : "text-light-600 hover:text-futureOrange-500 dark:text-snow-200"
                }`}
        >
            {label}
        </button>
    );

    return (
        <div role="group" aria-label={title} className="flex flex-col items-center gap-2 rounded-lg border border-light-200 p-3 sm:gap-3 sm:p-4 dark:border-night-100">
            <span className="text-xs font-bold uppercase tracking-wide text-light-500 dark:text-snow-300">{title}</span>
            <div role="group" aria-label={`${title} Form`} className="flex w-full gap-1 rounded-lg bg-light-100 p-1 dark:bg-night-200">
                {shapeButton("round", "Rund")}
                {shapeButton("rect", "Blech")}
            </div>
            <div className="flex w-full flex-col gap-2">
                <NumberField label={`${title} Preis pro Stück in Euro`} unit="€" placeholder={pizza.count > 1 ? "Preis pro Stück" : "Preis"} value={pizza.price} onChange={(price) => set({ price })} />
                {pizza.shape === "round" ? (
                    <NumberField label={`${title} Durchmesser in Zentimetern`} unit="cm" placeholder="Durchmesser" value={pizza.diameter} onChange={(diameter) => set({ diameter })} />
                ) : (
                    <div className="flex items-center gap-2">
                        <NumberField label={`${title} Länge in Zentimetern`} unit="cm" placeholder="Länge" value={pizza.length} onChange={(length) => set({ length })} />
                        <span aria-hidden="true" className="text-light-400 dark:text-snow-300">×</span>
                        <NumberField label={`${title} Breite in Zentimetern`} unit="cm" placeholder="Breite" value={pizza.width} onChange={(width) => set({ width })} />
                    </div>
                )}
                <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-light-600 dark:text-snow-300">Anzahl</span>
                    <div className="flex items-center gap-2">
                        <button type="button" className={smallButton} aria-label={`${title}: eine weniger`} disabled={pizza.count <= 1} onClick={() => set({ count: clampCount(pizza.count - 1) })}>
                            −
                        </button>
                        <output aria-label={`${title} Anzahl`} className="w-8 text-center font-mono text-lg font-semibold tabular-nums text-light-900 dark:text-snow-50">
                            {pizza.count}
                        </output>
                        <button type="button" className={smallButton} aria-label={`${title}: eine mehr`} disabled={pizza.count >= PIZZA_COUNT_MAX} onClick={() => set({ count: clampCount(pizza.count + 1) })}>
                            +
                        </button>
                    </div>
                </div>
            </div>
            <div className="w-full text-center text-xs leading-5 text-light-600 sm:text-sm dark:text-snow-300">
                <p>Fläche: {metrics.area.toFixed(0)} cm²{pizza.count > 1 && ` × ${pizza.count} = ${metrics.totalArea.toFixed(0)} cm²`}</p>
                {pizza.count > 1 && <p>Gesamtpreis: {euro(metrics.totalPrice)}</p>}
                <p>Preis/Fläche: {(metrics.pricePerArea * 100).toFixed(2)} ct/cm²</p>
            </div>
        </div>
    );
}

function Comparison({ pizzas }: { pizzas: [PizzaOffer, PizzaOffer] }) {
    const result = comparePizzas(pizzas[0], pizzas[1]);

    if (!result) {
        return (
            <div className="col-span-1 pt-2 text-center text-sm text-light-400 dark:text-snow-300 sm:col-span-2">
                Preis und Größe für beide Pizzen eingeben, um sie zu vergleichen.
            </div>
        );
    }

    const { larger, extraAreaPercentage, fairPriceOfLarger, moneySaved, discountPercentage } = result;
    const big = NAMES[larger];
    const small = NAMES[larger === 0 ? 1 : 0];
    const sameArea = extraAreaPercentage < 0.05;
    const verdict =
        Math.abs(moneySaved) < 0.005
            ? "Beide kosten gleich viel pro cm²."
            : sameArea
                ? `Gleich viel Pizza, aber ${moneySaved > 0 ? big : small} ist ${euro(Math.abs(moneySaved))} günstiger.`
                : moneySaved > 0
                    ? `Du sparst ${euro(moneySaved)} (${discountPercentage.toFixed(1)} %) mit ${big}.`
                    : `${big} ist ${euro(-moneySaved)} zu teuer – nimm lieber ${small}.`;

    return (
        <div aria-live="polite" className="col-span-1 rounded-lg bg-futureOrange-50 p-4 text-center text-sm text-light-800 dark:bg-[#f6600024] dark:text-snow-50 sm:col-span-2">
            {!sameArea && (
                <p>
                    {big} hat {extraAreaPercentage.toFixed(0)} % mehr Fläche. Zum cm²-Preis von {small} würde sie {euro(fairPriceOfLarger)} kosten.
                </p>
            )}
            <p className="mt-1 font-semibold text-futureOrange-600 dark:text-futureOrange-500">{verdict}</p>
        </div>
    );
}

export default function PizzaCalc() {
    const [pizzas, setPizzas] = useState<[PizzaOffer, PizzaOffer]>([EMPTY_PIZZA, EMPTY_PIZZA]);
    // Read after mount (the page is pre-rendered); nothing is written before,
    // so the empty defaults never overwrite stored input.
    const [loaded, setLoaded] = useState(false);

    const readStored = () => {
        try {
            return parseStoredOffers(localStorage.getItem(PIZZA_STORAGE_KEY));
        } catch {
            return null; // storage blocked (privacy mode etc.)
        }
    };

    useEffect(() => {
        const stored = readStored();
        if (stored) setPizzas(stored);
        setLoaded(true);
    }, []);

    // Restored from a backup, reset, or changed in another tab.
    useStorageChange([PIZZA_STORAGE_KEY], () => setPizzas(readStored() ?? [EMPTY_PIZZA, EMPTY_PIZZA]));

    useEffect(() => {
        if (!loaded) return;
        try {
            localStorage.setItem(PIZZA_STORAGE_KEY, JSON.stringify(pizzas));
        } catch {
            // ignore, the calculator still works without storage
        }
    }, [pizzas, loaded]);

    const update = (index: 0 | 1) => (next: PizzaOffer) =>
        setPizzas((prev) => (index === 0 ? [next, prev[1]] : [prev[0], next]));
    const isEmpty = pizzas.every((p) => JSON.stringify(p) === JSON.stringify(EMPTY_PIZZA));

    return (
        <div className="grid h-full w-full grid-cols-1 content-start gap-3 sm:grid-cols-2 sm:gap-6">
            <PizzaCard title={NAMES[0]} pizza={pizzas[0]} onChange={update(0)} />
            <PizzaCard title={NAMES[1]} pizza={pizzas[1]} onChange={update(1)} />
            <Comparison pizzas={pizzas} />
            {!isEmpty && (
                <div className="col-span-1 flex justify-center sm:col-span-2">
                    <button type="button" className={`${smallButton} px-4 text-sm`} onClick={() => setPizzas([EMPTY_PIZZA, EMPTY_PIZZA])}>
                        Zurücksetzen
                    </button>
                </div>
            )}
        </div>
    );
}
