// Where the black hole sits and how big it is, in CSS px, shared by the GPU
// sky and its canvas fallback. On a phone the page's text fills the width, so
// the hole is smaller and tucked into the top corner, clear of the name.
export const COMPACT_WIDTH = 768;

export function placeHole(w: number, h: number) {
  if (w < COMPACT_WIDTH) {
    const r = Math.min(w * 0.085, 44);
    return { x: w * 0.8, y: 56 + r * 1.9, r };
  }
  return { x: w * 0.78, y: h * 0.3, r: Math.min(w, h) * 0.11 };
}
