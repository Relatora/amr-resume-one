"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import type { Architecture, Protection, Step } from "@/data/architecture/types";
import { place, type Placed } from "./layout";
import CheckIcon from "./CheckIcon";

// A project's architecture, drawn as walls and what crosses them. A packet
// follows one real request at a time, through each check, and a caption says
// what is happening. Routes play by themselves and can be paused or stepped;
// with reduced motion nothing plays until asked, and the packet jumps.
//
// The packet moves with a transform only, so phones composite it smoothly.

const TRAVEL_MS = 1300;
const READ_MS_PER_CHARACTER = 34;
const SHORTEST_READ_MS = 1700;
// How much of the list below the diagram shows, so people find it.
const PEEK = 52;

interface Props {
  name: string;
  accent: string;
  architecture: Architecture;
  onClose: () => void;
}

export default function ArchitectureDialog({ name, accent, architecture: a, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion() ?? false;
  const [routeId, setRouteId] = useState(a.routes[0].id);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!reduce);
  const [picked, setPicked] = useState<Protection | null>(null);

  const route = a.routes.find((r) => r.id === routeId)!;
  const step = route.steps[index];
  const last = index === route.steps.length - 1;

  useEffect(() => {
    const el = dialog.current!;
    const root = document.documentElement;
    const before = root.style.overflow;
    el.showModal();
    root.style.overflow = "hidden";
    root.classList.add("intro-covers"); // the sky behind rests, as it does under the intro
    return () => {
      root.style.overflow = before;
      root.classList.remove("intro-covers");
      el.close();
    };
  }, []);

  // The next step, once this one has travelled and been read.
  useEffect(() => {
    if (!playing || picked) return;
    const read = Math.max(SHORTEST_READ_MS, step.say.length * READ_MS_PER_CHARACTER);
    const next = setTimeout(() => (last ? setPlaying(false) : setIndex(index + 1)), TRAVEL_MS + read);
    return () => clearTimeout(next);
  }, [playing, picked, step, last, index]);

  const choose = (id: string) => {
    setPicked(null);
    setRouteId(id);
    setIndex(0);
    setPlaying(!reduce);
  };
  const go = (to: number) => {
    setPicked(null);
    setPlaying(false);
    setIndex(to);
  };
  const playOrPause = () => {
    setPicked(null);
    if (!playing && last) setIndex(0);
    setPlaying(!playing || !!picked);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="architecture-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="architecture m-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-canvas p-0 text-ink backdrop:bg-black/70 md:h-[min(94dvh,860px)] md:w-[min(96vw,1240px)] md:rounded-[28px] md:border md:border-line"
      style={{ "--accent": accent } as React.CSSProperties}
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start gap-4 px-4 pt-4 sm:px-7 sm:pt-6">
          <div className="min-w-0 flex-1">
            <h2 id="architecture-title" className="font-display text-xl font-extrabold tracking-[-0.02em] sm:text-3xl">
              How {name} is built
            </h2>
            <p className="mt-1 max-w-[68ch] text-sm leading-snug text-ink-dim sm:text-base">{a.summary}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="hover-veil grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line"
          >
            <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
            </svg>
          </button>
        </header>

        <div role="group" aria-label="Follow a request" className="flex shrink-0 gap-2 overflow-x-auto px-4 pb-1 pt-3 [scrollbar-width:none] sm:px-7">
          {a.routes.map((r) => (
            <button
              key={r.id}
              onClick={() => choose(r.id)}
              aria-pressed={r.id === routeId}
              className="architecture-route min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-line px-4 text-sm font-semibold"
            >
              {r.name}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 sm:px-5">
          <Stage a={a} step={step} before={route.steps.slice(0, index)} stepKey={`${routeId}.${index}`} picked={picked} onPick={setPicked} reduce={reduce} />

          <section aria-labelledby="architecture-protections" className="px-2 pb-6 pt-4">
            <h3 id="architecture-protections" className="font-display text-lg font-bold">
              What protects it
            </h3>
            <ul className="mt-3 grid gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {a.protections.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => setPicked(picked?.id === p.id ? null : p)}
                    aria-pressed={picked?.id === p.id}
                    className="architecture-protection flex w-full cursor-pointer items-start gap-3 rounded-xl p-2 text-left"
                  >
                    <span className="architecture-check mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full">
                      <CheckIcon kind={p.kind} className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">{p.name}</span>
                      <span className="block text-sm leading-snug text-ink-dim">{p.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-[80ch] text-sm leading-snug text-ink-dim">
              <strong className="font-semibold text-ink">Not covered yet.</strong> {a.limits}
            </p>
          </section>
        </div>

        <footer className="flex items-center gap-3 border-t border-line bg-canvas-soft px-4 py-3 sm:gap-5 sm:px-7">
          <div className="flex shrink-0 items-center gap-1">
            <Control label="Previous step" onClick={() => go(index - 1)} disabled={index === 0} path="M10 3 5 8l5 5" />
            <button
              onClick={playOrPause}
              aria-label={playing && !picked ? "Pause" : last ? "Play again" : "Play"}
              className="architecture-play grid h-12 w-12 cursor-pointer place-items-center rounded-full"
            >
              <svg aria-hidden viewBox="0 0 16 16" className="h-5 w-5 fill-current">
                <path d={playing && !picked ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 2.8v10.4L13 8z"} />
              </svg>
            </button>
            <Control label="Next step" onClick={() => go(index + 1)} disabled={last} path="M6 3l5 5-5 5" />
          </div>
          <p aria-live={playing ? "off" : "polite"} className="flex min-h-[4.1em] flex-1 items-center text-sm leading-snug sm:min-h-[2.8em] sm:text-base">
            <span>
              {picked ? (
                <><strong className="font-semibold">{picked.name}.</strong> {picked.detail}</>
              ) : (
                step.say
              )}
            </span>
          </p>
          {!picked && (
            <p className="hidden shrink-0 text-sm tabular-nums text-ink-dim sm:block">
              Step {index + 1} of {route.steps.length}
            </p>
          )}
        </footer>
      </div>
    </dialog>
  );
}

function Control({ label, path, ...rest }: { label: string; path: string; onClick: () => void; disabled: boolean }) {
  return (
    <button {...rest} aria-label={label} className="hover-veil grid h-11 w-11 cursor-pointer place-items-center rounded-full disabled:cursor-default disabled:opacity-30">
      <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </button>
  );
}

interface StageProps {
  a: Architecture;
  step: Step;
  before: Step[]; // the steps already taken
  stepKey: string;
  picked: Protection | null;
  onPick: (p: Protection | null) => void;
  reduce: boolean;
}

function Stage({ a, step, before, stepKey, picked, onPick, reduce }: StageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);

  useLayoutEffect(() => {
    const el = frame.current!;
    // Nothing has a size until the dialog is open; the observer reports then.
    const measure = () => {
      if (el.clientWidth) setPlaced(place(a, el.clientWidth, el.parentElement!.clientHeight - PEEK));
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(el.parentElement!);
    return () => watch.disconnect();
  }, [a]);

  const link = a.links.find((l) => l.id === step.link)!;
  const lit = useMemo(
    () => new Set(picked ? picked.at : [link.id, link.from, link.to]),
    [picked, link]
  );
  const past = new Set(picked ? [] : before.map((s) => s.link));
  const arriving = picked ? null : step.back ? link.from : link.to;

  return (
    <div ref={frame} className="relative" style={{ height: placed?.height }} data-picked={picked ? "" : undefined}>
      {placed && (
        <>
          {placed.zones.map(({ zone, box }) => (
            <div
              key={zone.name}
              className="architecture-zone absolute rounded-2xl"
              data-outside={zone.outside || undefined}
              style={{ left: box.x - box.w / 2, top: box.y - box.h / 2, width: box.w, height: box.h }}
            >
              <span className="absolute left-3 top-1.5 text-xs font-semibold text-ink-dim">{zone.name}</span>
            </div>
          ))}

          <svg aria-hidden className="absolute inset-0 overflow-visible" width={placed.width} height={placed.height}>
            {placed.links.map(({ link: l, d }) => (
              <g key={l.id}>
                <path d={d} className="architecture-link" strokeDasharray={l.optional ? "3 5" : undefined} />
                <path d={d} className="architecture-link-past" data-on={past.has(l.id) || undefined} />
                {lit.has(l.id) && (
                  <path
                    // Drawn again for each step, in the direction the packet moves.
                    key={picked ? picked.id : stepKey}
                    d={d}
                    pathLength={1}
                    className="architecture-link-lit"
                    data-back={(!picked && step.back) || undefined}
                    data-still={picked ? "" : undefined}
                  />
                )}
              </g>
            ))}
          </svg>

          {a.parts.map((p, i) => {
            const box = placed.parts.get(p.id)!;
            return (
              <div
                key={p.id}
                className="architecture-part absolute flex flex-col justify-center rounded-xl px-1 text-center leading-tight sm:rounded-2xl"
                data-guard={p.guard ? "" : undefined}
                data-on={lit.has(p.id) || undefined}
                data-arriving={p.id === arriving || undefined}
                style={{ left: box.x - box.w / 2, top: box.y - box.h / 2, width: box.w, height: box.h, animationDelay: `${i * 35}ms` }}
              >
                {p.guard && (
                  <span className="architecture-check absolute -bottom-3 left-1/2 grid h-6 w-6 -translate-x-1/2 place-items-center rounded-full">
                    <CheckIcon kind={p.guard} className="h-3.5 w-3.5" />
                  </span>
                )}
                {p.guard && p.id === arriving && <span key={stepKey} aria-hidden className="architecture-ripple rounded-[inherit]" data-late="" />}
                <span className="text-[12px] font-semibold min-[380px]:text-[13px] md:text-base">{p.name}</span>
                <span className="text-[11px] text-ink-dim md:text-[13px]">{p.note}</span>
              </div>
            );
          })}

          {placed.links.map(({ link: l, gate }) => {
            if (!l.gate) return null;
            const about = a.protections.find((p) => p.at.includes(l.id));
            return (
              <button
                key={l.id}
                onClick={() => about && onPick(picked?.id === about.id ? null : about)}
                aria-label={about ? `${about.name}: what it does` : undefined}
                className="architecture-gate absolute grid h-11 w-11 cursor-pointer place-items-center"
                data-on={lit.has(l.id) || undefined}
                style={{ left: gate.x - 22, top: gate.y - 22 }}
              >
                <span className="architecture-check relative grid h-6 w-6 place-items-center rounded-full md:h-7 md:w-7">
                  {!picked && l.id === step.link && <span key={stepKey} aria-hidden className="architecture-ripple rounded-full" />}
                  <CheckIcon kind={l.gate} className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}

          {!picked && <Packet key={stepKey} step={step} placed={placed} reduce={reduce} />}
        </>
      )}
    </div>
  );
}

function Packet({ step, placed, reduce }: { step: Step; placed: Placed; reduce: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [arrived, setArrived] = useState(reduce);

  // The link as points, so the packet can be moved by a transform alone. It
  // rests on the top edge of a part, where it doesn't cover the part's name.
  const points = useCallback(() => {
    const { link, d } = placed.links.find((l) => l.link.id === step.link)!;
    const rest = (id: string) => {
      const box = placed.parts.get(id)!;
      return { x: box.x, y: box.y - box.h / 2 - 7 };
    };
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    const length = path.getTotalLength();
    const half = el.current!.offsetWidth / 2 + 4;
    const along = Array.from({ length: 21 }, (_, i) => path.getPointAtLength((length * i) / 20));
    // A wide label near the edge slides along it rather than off the screen.
    const all = [rest(link.from), ...along, rest(link.to)].map((p) => ({
      x: Math.min(placed.width - half, Math.max(half, p.x)),
      y: p.y,
    }));
    return step.back ? all.reverse() : all;
  }, [placed, step]);

  useLayoutEffect(() => {
    const node = el.current!;
    const path = points();
    // Even speed along the way, however the points are spaced.
    const travelled = path.map(() => 0);
    for (let i = 1; i < path.length; i++) {
      travelled[i] = travelled[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    }
    const total = travelled[path.length - 1] || 1;
    const frames = path.map((p, i) => ({
      transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`,
      offset: travelled[i] / total,
    }));
    const end = frames[frames.length - 1].transform;
    if (reduce) {
      node.style.transform = end;
      return;
    }
    const move = node.animate(frames, { duration: TRAVEL_MS, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "both" });
    move.onfinish = () => {
      node.style.transform = end;
      setArrived(true);
    };
    // The part it is heading for may be below the fold on a phone.
    const goal = path[path.length - 1];
    const scroller = node.closest<HTMLElement>(".overflow-y-auto");
    if (scroller && placed.height > scroller.clientHeight) {
      scroller.scrollTo({ top: Math.max(0, goal.y - scroller.clientHeight / 2), behavior: "smooth" });
    }
    return () => move.cancel();
  }, [points, reduce, placed.height]);

  const text = arrived && step.becomes ? step.becomes : step.carry;
  return (
    <div ref={el} className="pointer-events-none absolute left-0 top-0 z-10 w-max max-w-[230px]">
      <span
        className="architecture-packet block rounded-full px-3 py-1 text-center text-xs font-semibold leading-tight sm:text-sm"
        data-refused={(arrived && step.refused) || undefined}
        data-changed={(arrived && !!step.becomes) || undefined}
      >
        {text}
      </span>
    </div>
  );
}
