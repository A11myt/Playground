import React, { useState, useEffect } from "react";

export default function TextCutter() {

    const [text, setText] = useState("");
    const [cuttedText, setCuttedText] = useState("");

    const handleTextChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
        setText(event.target.value);
        const trimmedText = event.target.value.split('"')
            .map((element, index) =>
                index % 2 === 0  // If it's an even index, remove spaces
                    ? element.replace(/\s+/g, '')
                    : element     // If it's an odd index, return the element as is
            )
            .join('"');
        setCuttedText(trimmedText);
    };
    return (
        <div className="grid grid-cols-2 gap-4  w-full h-full p-4">
            <textarea
                className="w-full h-full resize-none rounded-md border border-light-200 bg-white p-3 text-light-900 placeholder:text-light-400 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50 dark:placeholder:text-night-50"
                placeholder="Text mit Anführungszeichen hier einfügen…"
                value={text}
                onChange={handleTextChange}
            />
            <textarea
                className="w-full h-full resize-none rounded-md border border-light-200 bg-light-50 p-3 text-light-900 placeholder:text-light-400 focus:outline-none dark:border-night-100 dark:bg-night-200 dark:text-snow-50 dark:placeholder:text-night-50"
                placeholder="Ergebnis erscheint hier"
                value={cuttedText}
                readOnly
            />
        </div>
    );
}