"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { ProjectEntry } from "@/lib/types";
import { accentAt } from "@/components/intro/transitions";

// The intro on phones and tablets: one still sheet with every project on it,
// which slides up off the page like a curtain. The ad-style spot in
// ProjectIntro cuts between full-screen layers, and phone GPUs flicker on
// that. Here nothing is swapped, scaled, blurred or faded over the page. The
// content rises into place once, and then a single layer moves once.
//
// The motion is plain CSS (see "Intro on phones" in globals.css), so it runs
// on the compositor even while the page behind is still starting up.

const HOLD_MS = 4200; // how long the sheet stays before it lifts by itself
const LIFT_MS = 600; // must match .phone-intro in globals.css
// The sky restarts behind the sheet a little early, so its first frames are
// already drawn when the sheet lifts.
const SKY_LEAD_MS = 500;

interface Props {
  projects: ProjectEntry[];
  brand: string;
  onClose: () => void;
}

export default function PhoneIntro({ projects, brand, onClose }: Props) {
  const [lifting, setLifting] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const lift = useCallback(() => setLifting(true), []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("intro-covers");
    const wake = setTimeout(() => root.classList.remove("intro-covers"), HOLD_MS - SKY_LEAD_MS);
    const leave = setTimeout(lift, HOLD_MS);
    const previous = document.activeElement as HTMLElement | null;
    sheet.current?.focus({ preventScroll: true });
    return () => {
      clearTimeout(wake);
      clearTimeout(leave);
      root.classList.remove("intro-covers");
      previous?.focus?.({ preventScroll: true });
    };
  }, [lift]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && lift();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lift]);

  // A timer rather than transitionend, which never fires if the transition
  // is cut short (a hidden tab, reduced motion).
  useEffect(() => {
    if (!lifting) return;
    // The hole starts its arrival while the sheet is still lifting.
    document.documentElement.classList.remove("intro-covers", "intro-open");
    const done = setTimeout(onClose, LIFT_MS);
    return () => clearTimeout(done);
  }, [lifting, onClose]);

  return (
    <div
      ref={sheet}
      role="dialog"
      aria-modal="true"
      aria-label="Project highlights"
      tabIndex={-1}
      onClick={lift}
      data-lifting={lifting || undefined}
      className="phone-intro fixed inset-x-0 top-0 z-[70] h-lvh bg-canvas text-ink outline-none"
    >
      <div className="mx-auto flex h-svh max-w-2xl flex-col justify-center gap-6 overflow-hidden px-5 py-16 [@media(max-height:500px)]:max-w-4xl [@media(max-height:500px)]:py-6">
        <div className="phone-intro-rise">
          <h2 className="font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">
            Built by {brand}
          </h2>
          <p className="mt-2 text-sm text-ink-dim">Selected projects</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 [@media(max-height:500px)]:grid-cols-6">
          {projects.map((p, i) => (
            <li key={p.id} className="phone-intro-rise" style={{ animationDelay: `${120 + i * 70}ms` }}>
              <div
                className="relative aspect-[16/10] overflow-hidden rounded-lg border bg-card"
                style={{ borderColor: accentAt(i) }}
              >
                <Image
                  src={p.image}
                  alt=""
                  fill
                  loading="eager"
                  sizes="(min-width: 640px) 220px, 50vw"
                  // Each picture fades in when it is ready, rather than all
                  // of them popping in at once. The class is set directly so
                  // that no render sits between loading and showing.
                  ref={(img) => {
                    if (img?.complete) img.classList.add("opacity-100");
                  }}
                  onLoad={(e) => e.currentTarget.classList.add("opacity-100")}
                  className="object-cover object-top opacity-0 transition-opacity duration-500"
                />
              </div>
              <p className="mt-1.5 text-sm font-semibold leading-tight">{p.name}</p>
            </li>
          ))}
        </ul>
      </div>
      <p className="absolute inset-x-0 top-[calc(100svh-2.25rem)] text-center font-mono text-xs text-ink-dim">
        v{process.env.APP_VERSION}
      </p>
      <button
        onClick={lift}
        className="absolute right-4 top-4 min-h-11 cursor-pointer rounded-full border border-line bg-card px-5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
      >
        Skip
      </button>
    </div>
  );
}
