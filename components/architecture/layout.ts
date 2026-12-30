import type { Architecture, Link, Part, Zone } from "@/data/architecture/types";

// Turns a diagram's grid into pixels. Wide screens read left to right; narrow
// ones read top to bottom, with the lanes side by side. Text keeps its size
// either way: the grid stretches, the type doesn't.

const LANES = 3;
const MARGIN = 26; // room for the links that run around the edge

export interface Box {
  x: number; // centre
  y: number;
  w: number;
  h: number;
}

export interface Placed {
  width: number;
  height: number;
  tall: boolean;
  parts: Map<string, Box>;
  zones: { zone: Zone; box: Box }[];
  links: { link: Link; d: string; gate: { x: number; y: number } }[];
}

export function place(a: Architecture, width: number, roomForHeight: number): Placed {
  const tall = width < 760;
  const rows = Math.max(...a.parts.map((p) => Math.ceil(p.along))) + 1;
  const height = tall
    ? Math.max(rows * 104, Math.min(rows * 124, roomForHeight))
    : Math.max(400, Math.min(560, roomForHeight));

  // The strip for links that go around the edge: the left on phones, the top otherwise.
  const strip = a.links.some((l) => l.around) ? MARGIN : 6;
  const alongSize = (tall ? height : width) / rows;
  const acrossSize = ((tall ? width : height) - strip) / LANES;

  const at = (along: number, across: number) => {
    const main = (along + 0.5) * alongSize;
    const cross = strip + (across + 0.5) * acrossSize;
    return tall ? { x: cross, y: main } : { x: main, y: cross };
  };

  const w = tall ? Math.min(acrossSize - 14, 150) : Math.min(alongSize * 0.74, 190);
  // Leaves room above the first lane for the zone's name.
  const h = tall ? 50 : Math.min(76, acrossSize - 60);
  const boxOf = (p: Part): Box => {
    const { x, y } = at(p.along, p.across);
    return { x, y: tall ? y + 5 : y, w, h }; // the zone's name is above it
  };
  const parts = new Map(a.parts.map((p) => [p.id, boxOf(p)]));

  const zones = a.zones.map((zone) => {
    const start = at(zone.along[0] - 0.5, zone.across[0] - 0.5);
    const end = at(zone.along[1] + 0.5, zone.across[1] + 0.5);
    const inset = tall ? 4 : 7;
    return {
      zone,
      box: {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
        w: end.x - start.x - inset * 2,
        h: end.y - start.y - inset * 2,
      },
    };
  });

  const links = a.links.map((link) => {
    const from = parts.get(link.from)!;
    const to = parts.get(link.to)!;
    return { link, ...(link.around ? around(from, to, tall) : across(from, to, tall)) };
  });

  return { width, height, tall, parts, zones, links };
}

// Straight through: out of the side facing the other part, in at the side facing back.
function across(a: Box, b: Box, tall: boolean) {
  const main = tall ? b.y - a.y : b.x - a.x;
  const alongside = Math.abs(main) < (tall ? a.h : a.w) * 0.6;
  // Leaves along x when the parts are side by side on x, and along y otherwise.
  const horizontal = tall ? alongside : !alongside;
  const s = Math.sign(horizontal ? b.x - a.x : b.y - a.y) || 1;
  const p = horizontal ? { x: a.x + (s * a.w) / 2, y: a.y } : { x: a.x, y: a.y + (s * a.h) / 2 };
  const q = horizontal ? { x: b.x - (s * b.w) / 2, y: b.y } : { x: b.x, y: b.y - (s * b.h) / 2 };
  const mx = (p.x + q.x) / 2;
  const my = (p.y + q.y) / 2;
  const d = horizontal
    ? `M${p.x} ${p.y}C${mx} ${p.y} ${mx} ${q.y} ${q.x} ${q.y}`
    : `M${p.x} ${p.y}C${p.x} ${my} ${q.x} ${my} ${q.x} ${q.y}`;
  return { d, gate: { x: mx, y: my } };
}

// Around the edge, over whatever sits between the two.
function around(a: Box, b: Box, tall: boolean) {
  const r = 10;
  const edge = 11;
  // Two of these can share a part, so each leaves on the side it is heading for.
  const shift = tall ? a.h * 0.22 : a.w * 0.28;
  if (tall) {
    const s = Math.sign(b.y - a.y);
    const [x0, y0, x1, y1] = [a.x - a.w / 2, a.y + s * shift, b.x - b.w / 2, b.y - s * shift];
    const d = `M${x0} ${y0}H${edge + r}Q${edge} ${y0} ${edge} ${y0 + s * r}V${y1 - s * r}Q${edge} ${y1} ${edge + r} ${y1}H${x1}`;
    return { d, gate: { x: edge + 2, y: (y0 + y1) / 2 } };
  }
  const s = Math.sign(b.x - a.x);
  const [x0, y0, x1, y1] = [a.x + s * shift, a.y - a.h / 2, b.x - s * shift, b.y - b.h / 2];
  const d = `M${x0} ${y0}V${edge + r}Q${x0} ${edge} ${x0 + s * r} ${edge}H${x1 - s * r}Q${x1} ${edge} ${x1} ${edge + r}V${y1}`;
  return { d, gate: { x: (x0 + x1) / 2, y: edge + 2 } };
}
