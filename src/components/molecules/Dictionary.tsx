import { useEffect, useRef } from "react";

export default function Dictionary({
    modals,
    openModal,
    activeModal,
}: {
    modals: { number: number; name: string }[];
    openModal: (number: number) => void;
    activeModal: number;
}) {
    const activeRef = useRef<HTMLButtonElement>(null);

    // On phones the chips form a horizontal strip; keep the active one in
    // view when navigating by swipe, keys or deep link. `nearest` leaves the
    // vertical sidebar on desktop untouched when the chip is already visible.
    useEffect(() => {
        activeRef.current?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "smooth" });
    }, [activeModal]);

    return (
        <nav className="h-full w-full border-b border-light-200 bg-snow-100/60 dark:border-night-100 dark:bg-night-200/60 sm:border-b-0 sm:border-r">
            <div className="flex flex-row gap-1 overflow-x-auto p-2 sm:flex-col sm:gap-1 sm:overflow-visible sm:p-3">
                {modals.map((modal) => {
                    const isActive = activeModal === modal.number;
                    return (
                        <button
                            key={modal.number}
                            ref={isActive ? activeRef : undefined}
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => openModal(modal.number)}
                            className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors sm:shrink ${isActive
                                ? "bg-futureOrange-50 text-futureOrange-700 dark:bg-futureOrange-500/10 dark:text-futureOrange-500"
                                : "text-light-600 hover:bg-snow-200/70 dark:text-snow-100 dark:hover:bg-night-100"
                                }`}
                        >
                            <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${isActive
                                    ? "bg-futureOrange-500 text-white"
                                    : "bg-light-200 text-light-700 dark:bg-night-50 dark:text-snow-50"
                                    }`}
                            >
                                {modal.number}
                            </span>
                            <span className="whitespace-nowrap">{modal.name}</span>
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}
