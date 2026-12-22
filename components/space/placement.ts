// Where the black hole sits and how big it is, in CSS px, shared by the GPU
// sky and its canvas fallback. On a phone the page's text fills the width, so
// the hole gets its own band between the header and the name; the hero's top
// padding leaves room for it (see Hero.tsx).
export const COMPACT_WIDTH = 768;

export interface HolePlace {
  x: number;
  y: number;
  r: number;
}

export function placeHole(w: number, h: number): HolePlace {
  if (w < COMPACT_WIDTH) {
    const r = Math.min(w * 0.11, 46);
    return { x: w * 0.66, y: 56 + r * 1.75, r };
  }
  return { x: w * 0.78, y: h * 0.3, r: Math.min(w, h) * 0.11 };
}

// The arrival: the hole starts small and off screen below, then swings in on
// a tightening spiral, growing as it comes, and settles into place. The GPU
// sky lenses the stars it passes on the way.
const ARRIVE_S = 3.2;
const SWEEP = 2.1; // radians turned about the resting place on the way in

export function arrivingHole(w: number, h: number, seconds: number): HolePlace {
  const rest = placeHole(w, h);
  const p = Math.min(1, Math.max(0, seconds / ARRIVE_S));
  if (p === 1) return rest;
  const left = Math.pow(1 - p, 3); // eases out, so it drifts to a stop
  const angle = left * SWEEP;
  // An ellipse fitted to the screen, so the path stays in view on a phone.
  return {
    x: rest.x + Math.cos(angle) * left * w * 0.6,
    y: rest.y + Math.sin(angle) * left * h * 1.25,
    r: rest.r * (1 - 0.7 * left),
  };
}

// The arrival waits while an intro covers the page (IntroProvider sets this
// class), so the visitor sees it.
export const introIsOpen = () => document.documentElement.classList.contains("intro-open");
