import { LEAF_PATH } from "../leaf";
import { CLIP, drift, float, lettering, RECT_VERT, rgb, smooth, type Film, type Kit } from "../show";

// A gust brings in autumn leaves, and they land as a turkey's tail. The
// turkey pops up in front of it, gives the tail a shake, and the next gust
// takes everything.

const LAND = 0.35; // the first leaf sets off
const POP = 1.75; // the turkey appears
const SHAKE = 2.75;

const LEAF_VERT = /* glsl */ `#version 300 es
precision highp float;
in vec2 aPos;
in vec4 aA; // tail: angle, distance, size, delay. Loose: x, depth, size, start
in vec4 aB; // colour, random
in float aLoose;
uniform vec2 uView;
uniform float uDpr, uT, uOut;
uniform vec3 uFan; // foot of the tail x, y and its radius
out vec2 vUv;
out vec4 vCol;
out float vFlip;
${CLIP}
void main() {
  float rnd = aB.w;
  vec2 at; float size, roll, tip, alpha = 1.0, dim = 1.0;
  if (aLoose < 0.5) {
    float k = clamp((uT - ${float(LAND)} - aA.w) / 1.05, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - k, 3.0);
    float over = sin(k * 3.14159) * (1.0 - k) * 0.35;
    // Shake: a wave runs through the feathers.
    float s = uT - ${float(SHAKE)};
    float shake = s > 0.0 ? sin(s * 26.0 - aA.x * 3.0) * exp(-s * 3.2) * 0.09 : 0.0;
    float sway = sin(uT * 1.6 + aA.x * 2.0) * 0.012;
    float a = aA.x + shake + sway + (1.0 - e) * (3.2 + rnd * 1.6) + over;
    float r = aA.y * uFan.z * (1.0 + (1.0 - e) * (1.6 + rnd * 1.2));
    at = uFan.xy + vec2(sin(a), -cos(a)) * r;
    at.x -= (1.0 - e) * (1.0 - e) * uView.x * 0.55;
    size = aA.z * uFan.z;
    roll = a + (1.0 - e) * (rnd - 0.5) * 9.0;
    tip = (1.0 - e) * (6.0 + rnd * 9.0) + shake * 2.0;
    alpha = smoothstep(0.0, 0.12, k);
  } else {
    float near = aA.y;
    float t = uT * (0.10 + 0.13 * near) + aA.w;
    at = vec2(fract(aA.x + t * 0.35 + sin(uT * 0.9 + rnd * 30.0) * 0.03) * 1.3 - 0.15, fract(t) * 1.3 - 0.15) * uView;
    size = aA.z * mix(0.45, 1.25, near) * min(uView.x * 1.3, uView.y) * 0.055;
    roll = rnd * 6.28 + uT * (rnd - 0.5) * 3.0;
    tip = uT * (1.2 + rnd * 2.0) + rnd * 20.0;
    alpha = smoothstep(0.0, 0.7, uT);
    dim = mix(0.38, 1.0, near);
  }
  // The gust that ends it.
  float g = max(uOut * 1.25 - rnd * 0.25, 0.0);
  at += vec2(g * g * uView.x * (1.1 + rnd), sin(g * 5.0 + rnd * 9.0) * 0.16 * uView.y * g - g * g * uView.y * 0.25);
  roll += g * (4.0 + rnd * 5.0);
  tip += g * (5.0 + rnd * 7.0);
  alpha *= 1.0 - smoothstep(0.6, 1.0, uOut);

  vec2 q = aPos * 2.0 - 1.0;
  float turn = cos(tip);
  q.x *= turn;
  float c = cos(roll), n = sin(roll);
  gl_Position = clip(at + vec2(c * q.x - n * q.y, n * q.x + c * q.y) * size);
  vUv = aPos;
  vFlip = 0.72 + 0.28 * turn;
  vCol = vec4(aB.rgb * dim, alpha);
}
`;
const LEAF_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vCol;
in float vFlip;
uniform sampler2D uTex;
out vec4 frag;
void main() {
  vec4 m = texture(uTex, vUv); // red: light and veins, alpha: the shape
  float tone = m.a > 0.01 ? m.r / m.a : 0.0;
  vec3 c = vCol.rgb * (0.42 + 0.95 * tone) * vFlip + vec3(1.0, 0.7, 0.3) * pow(tone, 5.0) * 0.18;
  frag = vec4(c, 1.0) * m.a * vCol.a;
}
`;
const BODY_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uTex;
uniform float uAlpha;
out vec4 frag;
void main() { frag = texture(uTex, vP * 0.5 + 0.5) * uAlpha; }
`;

function paintLeaf(ctx: CanvasRenderingContext2D) {
  ctx.translate(100, 100);
  ctx.save();
  ctx.scale(0.047, 0.047);
  const g = ctx.createLinearGradient(-1500, -1900, 1300, 1800);
  g.addColorStop(0, "#e8e8e8");
  g.addColorStop(1, "#858585");
  ctx.fillStyle = g;
  ctx.fill(new Path2D(LEAF_PATH));
  ctx.clip(new Path2D(LEAF_PATH));
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 52;
  ctx.beginPath();
  for (const [x, y] of [[0, -1900], [-1500, -520], [1500, -520], [-800, -1100], [800, -1100], [-900, 700], [900, 700]]) {
    ctx.moveTo(0, 1100);
    ctx.quadraticCurveTo(x * 0.18, 300, x, y);
  }
  ctx.stroke();
  ctx.restore();
}

// The bird, in a box 200 wide and 240 tall, standing on its lower edge.
function paintTurkey(ctx: CanvasRenderingContext2D) {
  const fill = (style: string | CanvasGradient, path: () => void) => {
    ctx.beginPath();
    path();
    ctx.fillStyle = style;
    ctx.fill();
  };
  ctx.strokeStyle = "#f0a02c";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (const x of [80, 120]) {
    ctx.beginPath();
    ctx.moveTo(x, 205);
    ctx.lineTo(x, 230);
    for (const d of [-11, 0, 11]) {
      ctx.moveTo(x, 228);
      ctx.lineTo(x + d, 236);
    }
    ctx.stroke();
  }
  const coat = ctx.createRadialGradient(82, 90, 10, 100, 140, 120);
  coat.addColorStop(0, "#9a5a34");
  coat.addColorStop(1, "#4d2413");
  // One outline from head to belly.
  fill(coat, () => {
    ctx.moveTo(100, 22);
    ctx.bezierCurveTo(134, 22, 142, 58, 134, 88);
    ctx.bezierCurveTo(130, 106, 172, 120, 172, 162);
    ctx.bezierCurveTo(172, 200, 138, 216, 100, 216);
    ctx.bezierCurveTo(62, 216, 28, 200, 28, 162);
    ctx.bezierCurveTo(28, 120, 70, 106, 66, 88);
    ctx.bezierCurveTo(58, 58, 66, 22, 100, 22);
  });
  // Belly feathers, in rows.
  [["#c98645", 146, 5], ["#dba05a", 166, 4], ["#ecc083", 186, 3]].forEach(([c, y, n]) => {
    for (let i = 0; i < (n as number); i++) {
      const x = 100 + (i - ((n as number) - 1) / 2) * 21;
      fill(c as string, () => ctx.ellipse(x, y as number, 12, 15, 0, 0, Math.PI));
    }
  });
  // Wings.
  for (const s of [-1, 1])
    fill("#6b3519", () => {
      ctx.moveTo(100 + s * 62, 124);
      ctx.bezierCurveTo(100 + s * 96, 134, 100 + s * 92, 180, 100 + s * 60, 196);
      ctx.bezierCurveTo(100 + s * 66, 172, 100 + s * 50, 150, 100 + s * 62, 124);
    });
  // Wattle, beak, eyes.
  fill("#d8263a", () => {
    ctx.moveTo(101, 74);
    ctx.bezierCurveTo(120, 80, 118, 112, 106, 113);
    ctx.bezierCurveTo(95, 112, 94, 90, 101, 74);
  });
  fill("#ffb52e", () => {
    ctx.moveTo(84, 66);
    ctx.quadraticCurveTo(100, 58, 116, 66);
    ctx.quadraticCurveTo(108, 84, 100, 88);
    ctx.quadraticCurveTo(92, 84, 84, 66);
  });
  for (const x of [85, 115]) {
    fill("#fffdf6", () => ctx.arc(x, 50, 11, 0, 7));
    fill("#23110a", () => ctx.arc(x + (100 - x) * 0.16, 51, 6, 0, 7));
    fill("#ffffff", () => ctx.arc(x - 2, 48, 2.2, 0, 7));
  }
}

const ROWS = [
  // distance, leaf size, how many, colours; the outer row lies at the back
  { at: 0.98, size: 0.27, n: 19, from: 0.1, tones: ["#a81f1f", "#c22d1c", "#8f1a28"] },
  { at: 0.76, size: 0.25, n: 16, from: 0.3, tones: ["#e0561b", "#d9481a", "#ee6c1f"] },
  { at: 0.55, size: 0.22, n: 13, from: 0.5, tones: ["#f39a24", "#f7b13a", "#ea8a1e"] },
  { at: 0.36, size: 0.18, n: 9, from: 0.7, tones: ["#f8cf62", "#f3be45"] },
];
const SPREAD = 1.92; // radians either side of straight up

export default function thanksgiving(kit: Kit): Film {
  const { gl } = kit;
  const prog = kit.program(LEAF_VERT, LEAF_FRAG, "leaves");
  const body = kit.program(RECT_VERT, BODY_FRAG, "turkey");
  const R = Math.random;
  const pick = (list: string[]) => rgb(list[Math.floor(R() * list.length)]);
  const layout: [string, number][] = [["aA", 4], ["aB", 4], ["aLoose", 1]];

  const tail: number[] = [];
  for (const row of ROWS)
    for (let i = 0; i < row.n; i++) {
      const a = -SPREAD + (2 * SPREAD * i) / (row.n - 1);
      // Each row opens like a fan, from the left.
      tail.push(a + (R() - 0.5) * 0.05, row.at * (0.98 + R() * 0.04), row.size, row.from + (i / row.n) * 0.35, ...pick(row.tones), R(), 0);
    }
  const loose = (n: number, near: () => number) =>
    Array.from({ length: n }, () => [R(), near(), 0.8 + R() * 0.5, R(), ...pick(ROWS[Math.floor(R() * 4)].tones), R(), 1]).flat();
  const tailMesh = kit.quads(prog, layout, tail);
  const farMesh = kit.quads(prog, layout, loose(46, () => R() * 0.5));
  const nearMesh = kit.quads(prog, layout, loose(6, () => 0.8 + R() * 0.2));
  const leafTex = kit.picture(200, 200, paintLeaf);
  const birdTex = kit.picture(200 * 1.6, 240 * 1.6, (ctx) => {
    ctx.scale(1.6, 1.6);
    paintTurkey(ctx);
  });
  const dust = drift(kit, 150);
  const words = lettering(kit, ["#fff6e4", "#ffbe5c"], "#ff7a2e");

  let fan = { x: 0, y: 0, r: 1 };
  return {
    hold: 5.2,
    still: 4.4,
    sky: { top: "#12070d", low: "#190b07", glow: "#4a1d08", at: [0.5, 0.42] },
    resize() {
      const { w, h } = kit.size;
      const shape = kit.shape();
      if (shape === "strip") {
        fan = { x: w * 0.24, y: h * 0.64, r: Math.min(h * 0.4, w * 0.19) };
        words.place(w * 0.72, h * 0.52, w * 0.44, h * 0.54, true);
      } else if (shape === "wide") {
        fan = { x: w / 2, y: h * 0.47, r: h * 0.3 };
        words.place(w / 2, h * 0.83, w * 0.72, h * 0.19, false);
      } else {
        const r = Math.min(w * 0.38, h * 0.225);
        fan = { x: w / 2, y: h * 0.4, r };
        words.place(w / 2, h * 0.4 + r * 0.8 + h * 0.13, w * 0.86, h * 0.2, true);
      }
    },
    draw({ t, out }) {
      dust(t, -0.05, 2.6, "#ffb95a", 0.6 * smooth(0, 0.8, t) * (1 - smooth(0.2, 0.8, out)));
      const leaves = (m: typeof tailMesh) => {
        kit.use(prog);
        gl.uniform1i(prog.u("uTex"), 0);
        gl.uniform1f(prog.u("uT"), t);
        gl.uniform1f(prog.u("uOut"), out);
        gl.uniform3f(prog.u("uFan"), fan.x, fan.y, fan.r);
        gl.bindTexture(gl.TEXTURE_2D, leafTex);
        gl.bindVertexArray(m.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, m.count);
      };
      leaves(farMesh);
      leaves(tailMesh);
      const age = t - POP;
      if (age > 0 && out < 1) {
        // Springs up from its feet, squashing as it lands.
        const s = 1 - Math.exp(-7 * age) * Math.cos(age * 15);
        const wide = 1 + Math.exp(-6 * age) * Math.sin(age * 15) * 0.22;
        const tall = fan.r * 1.32 * Math.max(0, s);
        const across = fan.r * 1.1 * wide * Math.min(1, age * 9);
        const foot = fan.y + fan.r * 0.74 + out * out * fan.r * 4;
        kit.use(body);
        gl.uniform1i(body.u("uTex"), 0);
        gl.uniform1f(body.u("uAlpha"), 1 - smooth(0.35, 0.7, out));
        gl.bindTexture(gl.TEXTURE_2D, birdTex);
        kit.rect(body, fan.x, foot - tall / 2, across, tall);
      }
      words.draw(smooth(POP + 0.1, POP + 1.35, t), 1 - smooth(0.1, 0.45, out));
      leaves(nearMesh);
    },
  };
}
