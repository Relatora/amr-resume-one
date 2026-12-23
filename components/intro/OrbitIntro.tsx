"use client";

import { useEffect, useRef } from "react";
import type { ProjectEntry } from "@/lib/types";
import { createScene, type Scene } from "@/components/intro/orbit/scene";

// The phone intro: a full-screen canvas (orbit/scene.ts) with a Skip button
// over it. Swiping spins the orbit, a tap or Escape leaves early.

interface Props {
  projects: ProjectEntry[];
  brand: string;
  onClose: () => void;
  onFail: () => void; // no WebGL2 here: show the still version instead
}

const TAP_PX = 10; // less movement than this is a tap, not a swipe

export default function OrbitIntro({ projects, brand, onClose, onFail }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const pointer = useRef<{ id: number; x: number; moved: number } | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    const el = root.current!;
    const previous = document.activeElement as HTMLElement | null;
    // Made here and not in the markup: a canvas keeps its context for life,
    // and this effect needs a fresh one each time it runs.
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "absolute inset-0 h-full w-full";
    try {
      scene.current = createScene({
        canvas,
        projects,
        title: `Built by ${brand}`,
        // The page's own sky rests while it is covered, wakes in time to be
        // seen through the hole, and then sends its hole in.
        onSwallow: () => {
          el.dataset.leaving = "";
          html.classList.remove("intro-covers");
        },
        onPortal: () => {
          el.style.background = "none";
          html.classList.remove("intro-open");
        },
        onDone: onClose,
      });
    } catch (err) {
      console.error("Phone intro failed, showing the still one:", err);
      return onFail();
    }
    html.classList.add("intro-covers");
    el.prepend(canvas);
    el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && scene.current?.leave();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      scene.current?.destroy();
      scene.current = null;
      canvas.remove();
      html.classList.remove("intro-covers");
      previous?.focus?.({ preventScroll: true });
    };
    // Only on mount: editing projects must not restart the film.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="Project highlights"
      tabIndex={-1}
      className="group fixed inset-x-0 top-0 z-[70] h-lvh touch-none select-none bg-[#04060c] outline-none"
      onPointerDown={(e) => {
        if (pointer.current) return;
        pointer.current = { id: e.pointerId, x: e.clientX, moved: 0 };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const p = pointer.current;
        if (p?.id !== e.pointerId) return;
        const dx = e.clientX - p.x;
        p.x = e.clientX;
        if (p.moved < TAP_PX && p.moved + Math.abs(dx) >= TAP_PX) scene.current?.grab();
        p.moved += Math.abs(dx);
        scene.current?.drag(dx);
      }}
      onPointerUp={(e) => {
        const p = pointer.current;
        if (p?.id !== e.pointerId) return;
        pointer.current = null;
        if (p.moved < TAP_PX) scene.current?.leave();
        else scene.current?.release();
      }}
      onPointerCancel={() => {
        pointer.current = null;
        scene.current?.release();
      }}
    >
      {/* What the canvas shows, for screen readers. */}
      <div className="sr-only">
        <h2>Built by {brand}</h2>
        <ul>
          {projects.map((p) => (
            <li key={p.id}>
              {p.name}: {p.tagline}
            </li>
          ))}
        </ul>
      </div>
      <p className="pointer-events-none absolute left-5 top-[1.6rem] font-mono text-xs text-[#9daabd] transition-opacity duration-300 group-data-leaving:opacity-0">
        v{process.env.APP_VERSION}
      </p>
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => scene.current?.leave()}
        className="absolute right-4 top-4 min-h-11 cursor-pointer rounded-full border border-white/20 bg-[#101830] px-5 text-sm font-medium text-white transition-opacity duration-300 group-data-leaving:opacity-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
      >
        Skip
      </button>
    </div>
  );
}
