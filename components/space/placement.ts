// Where the black hole sits and how big it is, in CSS px, shared by the GPU
// sky and its canvas fallback. On a phone the page's text fills the width, so
// the hole gets its own band between the header and the name; the hero's top
// padding leaves room for it (see Hero.tsx). On anything wider the hero's text
// is measured, and the hole takes the biggest spot that is clear of it.
export const COMPACT_WIDTH = 768;

export interface HolePlace {
  x: number;
  y: number;
  r: number;
}

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

const HEADER = 56;
const MARGIN = 14; // clear sky between the hole and any text
const SMALLEST = 22;
// How far the hole is drawn, in shadow radii: the lensed halo is a circle, and
// the disk seen edge-on is a long flat band across it.
const HALO = 1.95;
const BAND = 3.4;
const BAND_UP = 0.45;
const BAND_DOWN = 0.4;

function touches(x: number, y: number, r: number, box: Box): boolean {
  const dx = Math.max(box.l - x, 0, x - box.r);
  const dy = Math.max(box.t - y, 0, y - box.b);
  if (Math.hypot(dx, dy) < HALO * r + MARGIN) return true;
  return (
    dx < BAND * r + MARGIN &&
    box.t < y + BAND_DOWN * r + MARGIN &&
    box.b > y - BAND_UP * r - MARGIN
  );
}

export function placeHole(w: number, h: number, text: Box[]): HolePlace {
  if (w < COMPACT_WIDTH) {
    const r = Math.min(w * 0.11, 46);
    return { x: w * 0.66, y: HEADER + r * 1.75, r };
  }
  // The favourite spot is right of the name. Try it and everything around it,
  // nearest first, and shrink the hole only when no spot is big enough.
  const fav = { x: w * 0.78, y: h * 0.3 };
  for (let r = Math.min(w, h) * 0.11; r > SMALLEST; r *= 0.95) {
    let best: HolePlace | null = null;
    let near = Infinity;
    const top = HEADER + HALO * r;
    for (let y = top; y <= Math.max(top, h * 0.6); y += 8) {
      // The band may run off the right edge, the halo may not.
      for (let x = w * 0.5; x <= w - (HALO - 0.2) * r; x += 8) {
        const d = Math.hypot(x - fav.x, y - fav.y);
        if (d < near && !text.some((box) => touches(x, y, r, box))) {
          near = d;
          best = { x, y, r };
        }
      }
    }
    if (best) return best;
  }
  return { x: w - BAND * SMALLEST, y: HEADER + HALO * SMALLEST, r: SMALLEST };
}

// Every line of text and every button in the hero, where they sit when the
// page is at the top and their entrance has finished.
function heroText(copy: HTMLElement): Box[] {
  const boxes: Box[] = [];
  const range = document.createRange();
  for (const block of copy.children) {
    const moved = new DOMMatrix(getComputedStyle(block).transform).m42;
    range.selectNodeContents(block);
    for (const b of range.getClientRects()) {
      if (b.width < 2 || b.height < 2) continue;
      const t = b.top + window.scrollY - moved;
      boxes.push({ l: b.left, t, r: b.right, b: t + b.height });
    }
  }
  return boxes;
}

// Keeps the hole's resting place up to date: measured again when the window
// or the hero's text changes, gliding over rather than jumping.
export function watchHole(size: () => { w: number; h: number }, onChange: () => void) {
  const copy = document.querySelector<HTMLElement>("[data-hero-copy]");
  const find = () => {
    const { w, h } = size();
    return placeHole(w, h, copy && w >= COMPACT_WIDTH ? heroText(copy) : []);
  };
  let rest = find();
  let now = rest;
  const measure = () => {
    rest = find();
    onChange();
  };
  const observer = new ResizeObserver(measure);
  if (copy) for (const block of copy.children) observer.observe(block);
  void document.fonts.ready.then(measure); // the real letters may be wider
  return {
    measure,
    rest: () => rest,
    // Where it is now: `dt` seconds closer to where it belongs.
    glide(dt: number): HolePlace {
      const k = 1 - Math.exp(-6 * dt);
      now = {
        x: now.x + (rest.x - now.x) * k,
        y: now.y + (rest.y - now.y) * k,
        r: now.r + (rest.r - now.r) * k,
      };
      return now;
    },
    stop: () => observer.disconnect(),
  };
}

// The arrival: the hole starts small and off screen below, then swings in on
// a tightening spiral, growing as it comes, and settles into place. The GPU
// sky lenses the stars it passes on the way.
const ARRIVE_S = 3.2;
const SWEEP = 2.1; // radians turned about the resting place on the way in

export function arrivingHole(rest: HolePlace, w: number, h: number, seconds: number): HolePlace {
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
