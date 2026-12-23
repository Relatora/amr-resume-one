import { CLIP, float, lettering, POINT_FRAG, rgb, smooth, type Film, type Kit } from "../show";

// The old year stands in dim sparks, blows apart, and the same sparks come
// back together as the new one, under fireworks.

const BANG = 1.25;
const FORMED = BANG + 1.05;
const DIGIT_SPARKS = 7000;

const YEAR_VERT = /* glsl */ `#version 300 es
precision highp float;
in vec4 aA; // place in the old year x, y; place in the new year x, y
in vec4 aB; // random
uniform vec2 uView;
uniform float uDpr, uT, uOut;
uniform vec4 uBox; // centre and width of the digits, spark scale
out vec4 vCol;
out float vKind;
${CLIP}
void main() {
  float a = aB.x * 6.2831853;
  float k = clamp((uT - ${float(BANG)} - aB.z * 0.12) / 0.95, 0.0, 1.0);
  float go = k * k * (3.0 - 2.0 * k);
  vec2 p = mix(aA.xy, aA.zw, go);
  // Out and back, turning as it goes.
  float away = sin(3.14159 * pow(k, 0.62)) * (0.08 + 0.95 * aB.y * aB.y);
  float turn = a + k * 2.4;
  p += vec2(cos(turn), sin(turn) * 0.75) * away;
  float birth = smoothstep(0.0, 0.5, uT - 0.15 - aB.w * 0.35);
  p.y += (1.0 - birth) * 0.10;
  float tw = 0.7 + 0.3 * sin(uT * (3.0 + aB.y * 6.0) + aB.w * 80.0);

  float hot = exp(-3.0 * max(uT - ${float(FORMED)}, 0.0)) * step(0.999, k);
  vec3 old = vec3(0.55, 0.68, 1.0);
  float x = aA.z + 0.5;
  vec3 fresh = mix(mix(vec3(1.0, 0.72, 0.20), vec3(1.0, 0.42, 0.42), smoothstep(0.1, 0.5, x)), vec3(0.62, 0.48, 1.0), smoothstep(0.5, 0.95, x));
  float band = exp(-pow((x + p.y * 0.4 - fract(uT * 0.42) * 2.4 + 0.5) * 6.0, 2.0));
  vec3 c = mix(old * 0.75, fresh, go) + vec3(1.0, 0.9, 0.7) * (away * 1.2 + 0.9 * hot + 0.55 * band * go);

  // The end: it all comes down as glitter.
  float f = uOut * (0.6 + 0.8 * aB.y);
  p += vec2((aB.x - 0.5) * 0.25 * f, 0.9 * f * f);
  float alpha = birth * tw * mix(0.62, 1.0, go) * (1.0 - smoothstep(0.2 + 0.4 * aB.w, 0.6 + 0.4 * aB.w, uOut));
  gl_Position = clip(uBox.xy + p * uBox.z);
  gl_PointSize = max((1.9 + 2.3 * aB.w * aB.w) * uBox.w, 1.1) * (1.0 + 0.5 * hot) * uDpr * 2.4;
  vCol = vec4(c, alpha);
  vKind = 0.0;
}
`;

const FIRE_VERT = /* glsl */ `#version 300 es
precision highp float;
in vec4 aA; // burst x, y (share of the screen), time, size
in vec4 aB; // direction x, y; how far back in the trail; random (below 0: the rocket)
in vec3 aC; // colour
uniform vec2 uView;
uniform float uDpr, uT, uOut;
out vec4 vCol;
out float vKind;
${CLIP}
void main() {
  float unit = min(uView.x * 1.25, uView.y);
  vec2 c = aA.xy * uView, s;
  float t = uT - aA.z - aB.z * 0.17, alpha, size = 2.6;
  vec3 col = aC;
  if (aB.w < 0.0) {
    // Going up: slows as it nears the top.
    float k = 1.0 + t / 0.75;
    s = c + vec2(aB.x * 6.0, (1.0 - k) * (1.0 - k) * uView.y * 0.62 + aB.z * 10.0);
    alpha = step(0.0, k) * step(k, 1.0) * (1.0 - aB.z) * 0.8;
    col = vec3(1.0, 0.82, 0.55);
  } else {
    float reach = aA.w * unit * (1.0 - exp(-3.1 * max(t, 0.0)));
    s = c + aB.xy * reach + vec2(0.0, 62.0 * t * t * (unit / 800.0 + 0.4));
    float life = clamp(1.0 - t / (1.25 + aB.w * 0.55), 0.0, 1.0);
    float crackle = mix(1.0, step(0.35, fract(sin(floor(uT * 22.0) + aB.w * 91.0) * 437.5)), smoothstep(0.55, 0.2, life));
    alpha = step(0.0, t) * pow(life, 1.25) * (1.0 - aB.z) * 0.95 * crackle;
    col = mix(col, vec3(1.0, 0.97, 0.9), exp(-7.0 * max(t, 0.0)));
    size = 3.0 * (1.0 - 0.5 * aB.z);
  }
  gl_Position = clip(s);
  gl_PointSize = size * uDpr * 2.4;
  vCol = vec4(col, alpha * (1.0 - smoothstep(0.35, 1.0, uOut)));
  vKind = 0.0;
}
`;

// Points spread evenly over the shape of a number, x in -0.5..0.5.
function scatter(text: string, font: string, count: number) {
  const W = 640, H = 260;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.font = `800 100px ${font}`;
  ctx.font = `800 ${(100 * W * 0.98) / ctx.measureText(text).width}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, W / 2, H / 2);
  const ink = ctx.getImageData(0, 0, W, H).data;
  const spots: number[] = [];
  for (let i = 0; i < W * H; i++) if (ink[i * 4 + 3] > 128) spots.push(i);
  // A shuffled walk through the ink: random, but no spot twice.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  return Array.from({ length: count }, (_, i) => {
    const s = spots[i % spots.length] ?? 0;
    return [((s % W) + Math.random()) / W - 0.5, (Math.floor(s / W) + Math.random() - H / 2) / W];
  });
}

const COLOURS = ["#ffc04d", "#ff5d73", "#5fd8ff", "#b69cff", "#5ff0b0", "#ffe9b8"];
// Where and when: x, y, seconds, size. The rockets leave 0.75 s earlier.
const SHELLS = [
  [0.5, 0.24, BANG, 0.34],
  [0.16, 0.2, BANG + 0.55, 0.22],
  [0.85, 0.17, BANG + 0.85, 0.24],
  [0.3, 0.12, BANG + 1.35, 0.2],
  [0.72, 0.3, BANG + 1.7, 0.2],
  [0.12, 0.36, BANG + 2.15, 0.19],
  [0.55, 0.12, BANG + 2.45, 0.26],
  [0.9, 0.38, BANG + 2.85, 0.18],
  [0.26, 0.2, BANG + 3.1, 0.24],
  [0.76, 0.14, BANG + 3.4, 0.27],
];

export default function newyear(kit: Kit): Film {
  const { gl, holiday, display } = kit;
  const year = kit.program(YEAR_VERT, POINT_FRAG, "year");
  const fire = kit.program(FIRE_VERT, POINT_FRAG, "fireworks");
  const R = Math.random;

  const from = scatter(String(holiday.year - 1), display, DIGIT_SPARKS);
  const to = scatter(String(holiday.year), display, DIGIT_SPARKS);
  const digits = kit.mesh(
    year,
    [["aA", 4], ["aB", 4]],
    from.flatMap((p, i) => [...p, ...to[i], R(), R(), R(), R()])
  );

  const sparks: number[] = [];
  SHELLS.forEach(([x, y, at, size], n) => {
    const main = rgb(COLOURS[n % COLOURS.length]);
    const second = rgb(COLOURS[(n + 2) % COLOURS.length]);
    for (let i = 0; i < 26; i++) sparks.push(x, y, at, size, R() - 0.5, 0, i / 26, -1, ...main);
    for (let i = 0; i < 120; i++) {
      // Even over a sphere, so the shell looks round.
      const u = 1 - (2 * (i + 0.5)) / 120, a = i * 2.39996, q = Math.sqrt(1 - u * u);
      const inner = i % 4 === 0;
      const v = (inner ? 0.55 : 1) * (0.92 + R() * 0.12), rnd = R();
      for (let j = 0; j < 6; j++)
        sparks.push(x, y, at, size, Math.cos(a) * q * v, u * v, j / 6, rnd, ...(inner ? second : main));
    }
  });
  const shells = kit.mesh(fire, [["aA", 4], ["aB", 4], ["aC", 3]], sparks);
  const words = lettering(kit, ["#ffffff", "#ffd58a"], "#ffb050");

  let box = [0, 0, 1, 1];
  return {
    hold: 5.5,
    still: FORMED + 1.9,
    sky: { top: "#02030d", low: "#090717", glow: "#150f33", at: [0.5, 0.45] },
    resize() {
      const { w, h } = kit.size;
      const shape = kit.shape();
      if (shape === "strip") {
        const wide = Math.min(w * 0.5, h * 1.5);
        box = [w * 0.3, h * 0.52, wide, wide / 520];
        words.place(w * 0.75, h * 0.55, w * 0.36, h * 0.52, true);
      } else if (shape === "wide") {
        const wide = Math.min(w * 0.62, h * 1.05);
        box = [w / 2, h * 0.47, wide, wide / 620];
        words.place(w / 2, h * 0.47 + wide * 0.17 + h * 0.13, w * 0.7, h * 0.18, false);
      } else {
        const wide = w * 0.88;
        box = [w / 2, h * 0.45, wide, Math.max(wide / 520, 0.62)];
        words.place(w / 2, h * 0.45 + wide * 0.17 + h * 0.13, w * 0.84, h * 0.2, true);
      }
    },
    draw({ t, out }) {
      kit.use(fire);
      gl.uniform1f(fire.u("uT"), t);
      gl.uniform1f(fire.u("uOut"), out);
      gl.bindVertexArray(shells.vao);
      gl.drawArrays(gl.POINTS, 0, shells.count);
      kit.use(year);
      gl.uniform1f(year.u("uT"), t);
      gl.uniform1f(year.u("uOut"), out);
      gl.uniform4f(year.u("uBox"), box[0], box[1], box[2], box[3]);
      gl.bindVertexArray(digits.vao);
      gl.drawArrays(gl.POINTS, 0, digits.count);
      words.draw(smooth(FORMED - 0.1, FORMED + 1.1, t), 1 - smooth(0.1, 0.5, out));
    },
  };
}
