"use client";

import { useEffect, useRef } from "react";
import type { Holiday, HolidayId } from "@/lib/holidays";
import { startShow, type Film, type Kit } from "@/components/holiday/show";
import christmas from "@/components/holiday/films/christmas";
import newyear from "@/components/holiday/films/newyear";
import thanksgiving from "@/components/holiday/films/thanksgiving";
import moon from "@/components/holiday/films/moon";

// A few seconds of celebration over the page. A tap, a scroll, any key or
// Skip ends it early.

const FILMS: Record<HolidayId, (kit: Kit) => Film> = {
  christmas,
  newyear,
  thanksgiving,
  ramadan: moon,
  "eid-fitr": moon,
  "eid-adha": moon,
};

interface Props {
  holiday: Holiday;
  brand: string;
  onReveal: () => void; // the page is about to show again
  onDone: () => void;
}

export default function HolidayGreeting({ holiday, brand, onReveal, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const leave = useRef(() => {});

  useEffect(() => {
    const html = document.documentElement;
    // Made here and not in the markup: a canvas keeps its context for life,
    // and this effect needs a fresh one each time it runs.
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "absolute inset-0 h-full w-full";
    root.current!.prepend(canvas);
    const wake = () => html.classList.remove("intro-covers");
    let show: ReturnType<typeof startShow>;
    try {
      show = startShow({
        canvas,
        holiday,
        signature: `from ${brand}`,
        still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        film: FILMS[holiday.id],
        onDark: () => html.classList.add("intro-covers"), // the sky below rests
        onReveal: () => {
          wake();
          onReveal();
        },
        onDone,
      });
    } catch (err) {
      // No WebGL2: the day goes by with just the hat.
      console.error("Holiday greeting failed:", err);
      canvas.remove();
      onReveal();
      return onDone();
    }
    leave.current = () => {
      if (root.current) root.current.dataset.leaving = "";
      wake();
      show.leave();
    };
    const go = () => leave.current();
    window.addEventListener("keydown", go);
    window.addEventListener("wheel", go, { passive: true });
    return () => {
      window.removeEventListener("keydown", go);
      window.removeEventListener("wheel", go);
      show.destroy();
      canvas.remove();
      wake();
    };
    // Plays once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={root}
      className="group fixed inset-x-0 top-0 z-[70] h-lvh touch-none select-none data-leaving:pointer-events-none"
      onPointerDown={() => leave.current()}
    >
      <p role="status" className="sr-only">
        {holiday.greeting.join(" ")}
        {holiday.id === "newyear" && ` ${holiday.year}`} from {brand}
      </p>
      <button
        onClick={() => leave.current()}
        className="absolute right-4 top-4 min-h-11 cursor-pointer rounded-full border border-white/20 bg-[#101830] px-5 text-sm font-medium text-white transition-opacity duration-300 group-data-leaving:opacity-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
      >
        Skip
      </button>
    </div>
  );
}
