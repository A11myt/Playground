import React, { useState } from "react";
import { comparePizzas, pizzaMetrics } from "@/lib/pizza";

interface PizzaInputState {
    price: number;
    diameter: number;
}

const inputClasses =
    "w-full rounded-md border border-light-200 bg-white py-2 pl-8 pr-2 text-sm text-light-900 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50";

function PizzaCard({ title, pizza, onChange }: { title: string; pizza: PizzaInputState; onChange: (next: PizzaInputState) => void }) {
    const metrics = pizzaMetrics(pizza.price, pizza.diameter);
    const field = (key: keyof PizzaInputState) => (e: React.ChangeEvent<HTMLInputElement>) =>
        onChange({ ...pizza, [key]: Math.max(0, Number(e.target.value)) });

    return (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-light-200 p-4 dark:border-night-100">
            <span className="text-xs font-bold uppercase tracking-wide text-light-500 dark:text-night-50">{title}</span>
            <div className="flex w-full flex-col gap-2">
                <label className="relative">
                    <span className="sr-only">{title} Preis in Euro</span>
                    <input className={inputClasses} type="number" min={0} step="0.1" placeholder="Preis" value={pizza.price || ""} onChange={field("price")} />
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 transform text-light-400 dark:text-night-50">€</span>
                </label>
                <label className="relative">
                    <span className="sr-only">{title} Durchmesser in Zentimetern</span>
                    <input className={inputClasses} type="number" min={0} placeholder="Durchmesser" value={pizza.diameter || ""} onChange={field("diameter")} />
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 transform text-light-400 dark:text-night-50">cm</span>
                </label>
            </div>
            <div className="w-full text-center text-sm text-light-600 dark:text-night-50">
                <p>Radius: {metrics.radius.toFixed(2)} cm</p>
                <p>Fläche: {metrics.area.toFixed(2)} cm²</p>
                <p>Preis/Fläche: {(metrics.pricePerArea * 100).toFixed(2)} ct/cm²</p>
            </div>
        </div>
    );
}

function Comparison({ pizza1, pizza2 }: { pizza1: PizzaInputState; pizza2: PizzaInputState }) {
    const result = comparePizzas(pizza1, pizza2);

    if (!result) {
        return (
            <div className="col-span-1 pt-2 text-center text-sm text-light-400 dark:text-night-50 sm:col-span-2">
                Preis und Durchmesser für beide Pizzen eingeben, um sie zu vergleichen.
            </div>
        );
    }

    const { fairPriceOfLarger, moneySaved, discountPercentage } = result;
    const verdict =
        Math.abs(moneySaved) < 0.005
            ? "Beide Pizzen kosten gleich viel pro cm²."
            : moneySaved > 0
                ? `Du sparst ${moneySaved.toFixed(2)} € (${discountPercentage.toFixed(1)} %) mit der größeren Pizza.`
                : `Die größere Pizza ist ${(-moneySaved).toFixed(2)} € zu teuer – nimm lieber die kleinere.`;

    return (
        <div className="col-span-1 rounded-lg bg-futureOrange-50 p-4 text-center text-sm text-light-800 dark:bg-futureOrange-500/10 dark:text-snow-50 sm:col-span-2">
            <p>Zum Preis der kleineren Pizza pro Fläche würde die größere {fairPriceOfLarger.toFixed(2)} € kosten.</p>
            <p className="mt-1 font-semibold text-futureOrange-600 dark:text-futureOrange-500">{verdict}</p>
        </div>
    );
}

export default function PizzaCalc() {
    const [pizza1, setPizza1] = useState<PizzaInputState>({ price: 0, diameter: 0 });
    const [pizza2, setPizza2] = useState<PizzaInputState>({ price: 0, diameter: 0 });

    return (
        <div className="grid h-full w-full grid-cols-1 content-start gap-6 sm:grid-cols-2">
            <PizzaCard title="Pizza 1" pizza={pizza1} onChange={setPizza1} />
            <PizzaCard title="Pizza 2" pizza={pizza2} onChange={setPizza2} />
            <Comparison pizza1={pizza1} pizza2={pizza2} />
        </div>
    );
}
