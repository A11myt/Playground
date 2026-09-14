import React, { useState, useEffect, Dispatch, SetStateAction } from 'react';

interface Pizza {
    price: number;
    diameter: number;
    radius: number;
    area: number;
    pricePerArea: number;
}

type InputChangeEvent = React.ChangeEvent<HTMLInputElement>;

interface PizzaInput {
    pizza: Pizza;
    setPizza: Dispatch<SetStateAction<Pizza>>;
}

const PizzaInput = ({ pizza, setPizza }: PizzaInput) => {

    useEffect(() => {
        const newRadius = pizza.diameter / 2;
        const newArea = Math.PI * Math.pow(newRadius, 2);
        const newPricePerArea = pizza.price / newArea;
        const newPizza = { ...pizza, radius: newRadius, area: newArea, pricePerArea: newPricePerArea };
        setPizza(newPizza);
        // Deliberately NOT depending on `pizza`/`setPizza`: setPizza replaces
        // `pizza` on every run, so adding it here would re-trigger this effect
        // forever. Only the two source fields should cause a recompute.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pizza.diameter, pizza.price]);

    const handlePriceChange = (e: InputChangeEvent) => {
        const newPrice = Number(e.target.value);
        setPizza(prevPizza => ({ ...prevPizza, price: newPrice }));
    };

    const handleDiameterChange = (e: InputChangeEvent) => {
        const newDiameter = Number(e.target.value);
        setPizza(prevPizza => ({ ...prevPizza, diameter: newDiameter }));
    };

    const inputClasses = "w-full rounded-md border border-light-200 bg-white py-2 pl-8 pr-2 text-sm text-light-900 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50";

    return (
        <div className="flex w-full flex-col gap-2">
            <div className="relative">
                <input className={inputClasses} type="number" placeholder="price" value={pizza.price || ""} onChange={handlePriceChange} />
                <span className="absolute left-2 top-1/2 -translate-y-1/2 transform text-light-400 dark:text-night-50">€</span>
            </div>
            <div className="relative">
                <input className={inputClasses} type="number" placeholder="Diameter" value={pizza.diameter || ""} onChange={handleDiameterChange} />
                <span className="absolute left-2 top-1/2 -translate-y-1/2 transform text-light-400 dark:text-night-50">cm</span>
            </div>
        </div>
    );
};

const PizzaOutput = ({ ...pizza }: Pizza) => {
    return (
        <div className="w-full text-center text-sm text-light-600 dark:text-night-50">
            <p>Radius: {pizza.radius.toFixed(2)} cm</p>
            <p>Fläche: {pizza.area.toFixed(2)} cm²</p>
            <p>Preis/Fläche: {pizza.pricePerArea.toFixed(3)} €/cm²</p>
        </div>
    );
}

const ComparePizza = ({ pizza1, pizza2 }: { pizza1: Pizza, pizza2: Pizza }) => {
    let smallerPizza, largerPizza;

    if (pizza1.area < pizza2.area) {
        smallerPizza = pizza1;
        largerPizza = pizza2;
    } else {
        smallerPizza = pizza2;
        largerPizza = pizza1;
    }

    if (!smallerPizza.area || !largerPizza.area) {
        return (
            <div className="col-span-1 sm:col-span-2 pt-2 text-center text-sm text-light-400 dark:text-night-50">
                Preis und Durchmesser für beide Pizzen eingeben, um sie zu vergleichen.
            </div>
        );
    }

    const priceOfLargerPizza = smallerPizza.pricePerArea * largerPizza.area;
    const moneySaved = priceOfLargerPizza - largerPizza.price;
    const discountPercentage = (moneySaved / priceOfLargerPizza) * 100;

    return (
        <div className="col-span-1 sm:col-span-2 rounded-lg bg-futureOrange-50 p-4 text-center text-sm text-light-800 dark:bg-futureOrange-500/10 dark:text-snow-50">
            <p>Zum Preis der kleineren Pizza pro Fläche würde die größere {priceOfLargerPizza.toFixed(2)} € kosten.</p>
            <p className="mt-1 font-semibold text-futureOrange-600 dark:text-futureOrange-500">
                Du sparst {moneySaved.toFixed(2)} € ({discountPercentage.toFixed(1)}%) mit der größeren Pizza.
            </p>
        </div>
    )
};

export default function PizzaCalc() {
    const [pizzaProps1, setPizzaProps1] = useState<Pizza>({ price: 0, diameter: 0, radius: 0, area: 0, pricePerArea: 0 });
    const [pizzaProps2, setPizzaProps2] = useState<Pizza>({ price: 0, diameter: 0, radius: 0, area: 0, pricePerArea: 0 });

    return (
        <div className="grid h-full w-full grid-cols-1 content-start gap-6 sm:grid-cols-2">
            <div className="flex flex-col items-center gap-3 rounded-lg border border-light-200 p-4 dark:border-night-100">
                <span className="text-xs font-bold uppercase tracking-wide text-light-500 dark:text-night-50">Pizza 1</span>
                <PizzaInput pizza={pizzaProps1} setPizza={setPizzaProps1} />
                <PizzaOutput {...pizzaProps1} />
            </div>
            <div className="flex flex-col items-center gap-3 rounded-lg border border-light-200 p-4 dark:border-night-100">
                <span className="text-xs font-bold uppercase tracking-wide text-light-500 dark:text-night-50">Pizza 2</span>
                <PizzaInput pizza={pizzaProps2} setPizza={setPizzaProps2} />
                <PizzaOutput {...pizzaProps2} />
            </div>

            <ComparePizza pizza1={pizzaProps1} pizza2={pizzaProps2} />
        </div>
    );
}
