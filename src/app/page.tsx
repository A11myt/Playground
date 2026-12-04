"use client";
import React, { useEffect, useState } from "react";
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

// Rendered by ToolPager itself (see `isOverview` below) — never mounted directly.
const NoComponent = () => null;

const modalConfigs = [
  { number: 1, name: "Übersicht", Component: NoComponent, bgColor: "#f66000", modalDate: { year: "2024", month: "May", day: "7th" }, isOverview: true },
  { number: 2, name: "Text Cutter", Component: TextCutter, bgColor: "#000000", modalDate: { year: "2024", month: "May", day: "7th" }, description: "Entfernt Leerzeichen außerhalb von Anführungszeichen." },
  { number: 3, name: "Prio List", Component: PrioList, bgColor: "#f66000", modalDate: { year: "2024", month: "May", day: "7th" }, description: "Mini-Aufgabenliste mit Prioritäten." },
  { number: 4, name: "Radial Menu", Component: Menu, bgColor: "#f66000", modalDate: { year: "2024", month: "May", day: "7th" }, description: "Interaktives Kreis-Kontextmenü." },
  { number: 5, name: "Calculator", Component: Calculator, bgColor: "#ffffff", modalDate: { year: "2024", month: "May", day: "7th" }, description: "Taschenrechner mit Kettenrechnung und Tastatursteuerung." },
  { number: 6, name: "Pizza Calc", Component: PizzaCalc, bgColor: "#ffffff", modalDate: { year: "2024", month: "May", day: "8th" }, description: "Vergleicht zwei Pizzen nach Preis pro Fläche." },
  { number: 7, name: "Scroll Animation", Component: ScrollAnimation, bgColor: "#ffffff", modalDate: { year: "2024", month: "June", day: "20th" }, description: "Fade-in-Effekte beim Scrollen." },
  { number: 8, name: "Colors", Component: Colors, bgColor: "#ffffff", modalDate: { year: "2024", month: "June", day: "21st" }, description: "Die komplette Farbpalette, Klick kopiert die Klasse." }
];

export default function Home() {
  const [modals, setModals] = useState<IModal[]>([]);
  const [currentModal, setCurrentModal] = useState<number>(1);

  const toggleDarkMode = () => {
    if (isDarkMode) {
      window.document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    } else {
      localStorage.setItem("theme", "dark");
      window.document.documentElement.classList.add("dark");
    }
    setIsDarkMode(!isDarkMode);
  };

  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const theme = localStorage.getItem("theme");
    if (theme === "dark") {
      window.document.documentElement.classList.add("dark");
      setIsDarkMode(true);
    }
  }, []);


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
    <div className={`flex flex-col w-full h-full ${isDarkMode ? 'dark' : ''}`}>
      <div className="relative h-full w-full overflow-hidden bg-snow-100 dark:bg-night-300">
        <Navbar color="" pages={modals.length} onClick={() => setCurrentModal(1)} toggleDarkMode={toggleDarkMode} isDarkMode={isDarkMode} />
        <div className="flex h-[calc(100%-55px)] w-full flex-col sm:flex-row">
          <div className="w-full shrink-0 sm:h-full sm:w-56">
            <Dictionary activeModal={currentModal} modals={modals} openModal={setCurrentModal} />
          </div>
          <div className="flex h-full min-h-0 w-full flex-1">
            <ToolPager tools={modalConfigs} current={currentModal} onChange={setCurrentModal} />
          </div>
        </div>
      </div>
    </div>
  );
}
