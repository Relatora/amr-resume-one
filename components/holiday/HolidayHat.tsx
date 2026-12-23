"use client";

import { useIntro } from "@/components/intro/IntroProvider";
import { useHoliday, type HolidayId } from "@/lib/holidays";
import { LEAF_PATH } from "@/components/holiday/leaf";

// What the first letter of a name wears on a holiday. Sized and placed in em,
// so it fits any font size; the parent must be position: relative. It drops
// in once the greeting is over.

function SantaHat() {
  return (
    <svg viewBox="0 0 120 100" className="w-full overflow-visible">
      <defs>
        <linearGradient id="hat-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff4a55" />
          <stop offset="0.55" stopColor="#d7162c" />
          <stop offset="1" stopColor="#8f0a1e" />
        </linearGradient>
        <radialGradient id="hat-fur" cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#cfd9ea" />
        </radialGradient>
      </defs>
      <path d="M14 74C18 40 36 10 62 8c24-2 40 14 46 38-10-8-20-10-28-6 8 10 12 22 14 34z" fill="url(#hat-red)" />
      <path d="M80 40c-6-8-14-12-22-12M84 48c2 8 3 16 3 24" fill="none" stroke="#7d0a1a" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
      <circle cx="108" cy="52" r="12" fill="url(#hat-fur)" />
      <g fill="url(#hat-fur)">
        <rect x="4" y="68" width="100" height="24" rx="12" />
        <circle cx="16" cy="78" r="12.5" />
        <circle cx="36" cy="81" r="13" />
        <circle cx="56" cy="80" r="13.5" />
        <circle cx="76" cy="81" r="13" />
        <circle cx="94" cy="79" r="12.5" />
      </g>
    </svg>
  );
}

function PartyHat() {
  return (
    <svg viewBox="0 0 120 120" className="w-full overflow-visible">
      <defs>
        <linearGradient id="hat-cone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8b7bff" />
          <stop offset="1" stopColor="#4a36c9" />
        </linearGradient>
        <clipPath id="hat-cut">
          <path d="M60 14 100 106Q60 120 20 106z" />
        </clipPath>
      </defs>
      <path d="M60 14 100 106Q60 120 20 106z" fill="url(#hat-cone)" />
      <g clipPath="url(#hat-cut)" fill="none" strokeWidth="9">
        <path d="M30 58q30 16 70-8" stroke="#ffd257" />
        <path d="M14 88q44 20 92-8" stroke="#2dd4bf" />
      </g>
      <g stroke="#ffd257" strokeWidth="5" strokeLinecap="round">
        <path d="M60 14 60-4M60 14 46 0M60 14 74 0M60 14 42 14M60 14 78 14" />
      </g>
      <circle cx="60" cy="14" r="8" fill="#fff2c2" />
    </svg>
  );
}

function Leaf() {
  return (
    <svg viewBox="-2100 -2100 4200 4200" className="w-full overflow-visible">
      <defs>
        <linearGradient id="hat-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff9a2e" />
          <stop offset="1" stopColor="#c02a16" />
        </linearGradient>
      </defs>
      <path d={LEAF_PATH} fill="url(#hat-leaf)" />
      <path d="M0 1200V-1400M0 900-1200-350M0 900 1200-350" fill="none" stroke="#ffd9a0" strokeOpacity="0.6" strokeWidth="70" strokeLinecap="round" />
    </svg>
  );
}

function Crescent() {
  return (
    <svg viewBox="0 0 100 100" className="w-full overflow-visible">
      <defs>
        <linearGradient id="hat-moon" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset="0.5" stopColor="#ffc95c" />
          <stop offset="1" stopColor="#c57f16" />
        </linearGradient>
      </defs>
      <path d="M62 8A44 44 0 1 0 92 66 36 36 0 1 1 62 8z" fill="url(#hat-moon)" />
      <path d="M72 22l4.4 9.6 10.4 1.2-7.8 7 2.2 10.4-9.2-5.2-9.2 5.2L65 39.8l-7.8-7 10.4-1.2z" fill="#ffe6a6" />
    </svg>
  );
}
const MOON = { Art: Crescent, place: "left-[0.14em] top-[-0.3em] w-[0.46em] [--tilt:-12deg]" };

const HATS: Record<HolidayId, { Art: () => React.ReactNode; place: string }> = {
  christmas: { Art: SantaHat, place: "left-[-0.07em] top-[-0.42em] w-[0.86em] [--tilt:-13deg]" },
  newyear: { Art: PartyHat, place: "left-[0.06em] top-[-0.5em] w-[0.62em] [--tilt:-10deg]" },
  thanksgiving: { Art: Leaf, place: "left-[0.08em] top-[-0.12em] w-[0.5em] [--tilt:-24deg]" },
  ramadan: MOON,
  "eid-fitr": MOON,
  "eid-adha": MOON,
};

export default function HolidayHat() {
  const holiday = useHoliday();
  const { greeted } = useIntro();
  if (!holiday || !greeted) return null;
  const { Art, place } = HATS[holiday.id];
  return (
    <span aria-hidden className={`holiday-hat pointer-events-none absolute ${place}`}>
      <Art />
    </span>
  );
}
