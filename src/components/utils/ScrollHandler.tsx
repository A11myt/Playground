import React, { useCallback, useEffect, useRef } from "react";

export default function ScrollHandler({ children, pageNumber }: { children: React.ReactNode, pageNumber?: number | undefined }) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const test = getFourFifthsOfDisplaySize();

  function getFourFifthsOfDisplaySize() {
    return typeof window !== "undefined" ? window.innerWidth * (5 / 5) : 0;
  }

  const scrollToPage = useCallback((pageNumber: number) => {
    const scrollDistance = pageNumber * test;
    scrollRef.current?.scrollTo({
      left: scrollDistance,
      behavior: "smooth",
    });
  }, [test]);

  useEffect(() => {
    if (pageNumber !== undefined) {
      scrollToPage(pageNumber);
    }
  }, [pageNumber, scrollToPage]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;

    const handleScroll = (e: WheelEvent) => {
      e.preventDefault();
      const index = Math.round(node.scrollLeft / test) + Math.sign(e.deltaY);
      const scrollDistance = index * test - node.scrollLeft;
      node.scrollBy({
        left: scrollDistance,
        behavior: "smooth",
      });
    };

    node.addEventListener("wheel", handleScroll);
    return () => {
      node.removeEventListener("wheel", handleScroll);
    };
  }, [test]);

  return (
    <div ref={scrollRef} className="h-[calc(100vh-55px)] w-full overflow-x-scroll flex flex-row">
      {children}
    </div>
  );
}
