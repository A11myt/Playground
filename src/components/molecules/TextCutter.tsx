import React, { useState } from "react";
import { cutText } from "@/lib/textCutter";

export default function TextCutter() {

    const [text, setText] = useState("");
    const [copied, setCopied] = useState(false);
    const cuttedText = cutText(text);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(cuttedText);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            // Clipboard API needs a secure context (https/localhost); ignore otherwise.
        }
    };

    return (
        <div className="grid h-full w-full grid-cols-1 gap-4 sm:grid-cols-2">
            <textarea
                className="w-full h-full resize-none rounded-md border border-light-200 bg-white p-3 text-light-900 placeholder:text-light-400 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50 dark:placeholder:text-night-50"
                placeholder="Text mit Anführungszeichen hier einfügen…"
                value={text}
                onChange={(event) => setText(event.target.value)}
            />
            <div className="relative h-full w-full">
                <textarea
                    className="w-full h-full resize-none rounded-md border border-light-200 bg-light-50 p-3 text-light-900 placeholder:text-light-400 focus:outline-none dark:border-night-100 dark:bg-night-200 dark:text-snow-50 dark:placeholder:text-night-50"
                    placeholder="Ergebnis erscheint hier"
                    value={cuttedText}
                    readOnly
                />
                <button
                    type="button"
                    disabled={!cuttedText}
                    onClick={copy}
                    className="absolute bottom-3 right-3 rounded-md bg-futureOrange-500 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-futureOrange-600 disabled:opacity-40"
                >
                    {copied ? "Kopiert ✓" : "Kopieren"}
                </button>
            </div>
        </div>
    );
}