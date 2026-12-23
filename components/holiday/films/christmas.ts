import { CLIP, drift, float, lettering, POINT_FRAG, RECT_VERT, rgb, smooth, type Film, type Kit } from "../show";

// A comet climbs a spiral and throws off a tree of light as it goes. At the
// top it becomes the star, the lights come on from there down, and in the end
// the whole tree bursts into sparks.

const CLIMB = 0.3; // when the comet sets off
const CLIMB_S = 1.35;
const LIT = CLIMB + CLIMB_S + 0.08; // the star ignites
const TURNS = 5;

const TREE_VERT = /* glsl */ `#version 300 es
precision highp float;
in vec4 aA; // height 0..1, angle, distance from the trunk 0..1, random
in vec4 aB; // colour, size
in float aK; // 0 needle, 1 bauble, 2 garland, 3 snow on the ground, 4 comet, 5 star burst
uniform vec2 uView;
uniform float uDpr, uT, uOut;
uniform vec3 uTree; // foot x, y and the tree's height
out vec4 vCol;
out float vKind;
${CLIP}
const float TAU = 6.2831853;
// Five skirts, each wide at its foot.
float skirt(float h) { return (1.0 - h) * 0.42 * (1.16 - 0.60 * fract(h * 5.0)) + 0.008; }
vec3 spiral(float h, float spin) {
  float a = h * TAU * ${float(TURNS)} + spin;
  float r = (1.0 - h) * 0.41 + 0.02;
  return vec3(cos(a) * r, h, sin(a) * r);
}
void main() {
  float spin = uT * 0.75, rnd = aA.w;
  float climb = clamp((uT - ${float(CLIMB)}) / ${float(CLIMB_S)}, 0.0, 1.0);
  vec3 p; vec4 c = vec4(aB.rgb, 1.0); float size = aB.w;
  vKind = 0.0;
  if (aK < 2.5) {
    float h = aA.x, a = aA.y + spin;
    float r = skirt(h) * aA.z;
    p = vec3(cos(a) * r, h - r * 0.20, sin(a) * r);
    if (aK > 1.5) p = spiral(h, spin) * vec3(1.06, 1.0, 1.06);
    // Thrown off by the comet as it passes this height.
    float k = clamp((uT - (${float(CLIMB)} + h * ${float(CLIMB_S)} + rnd * 0.12)) / 0.65, 0.0, 1.0);
    k = 1.0 - pow(1.0 - k, 3.0);
    p = mix(spiral(h, spin), p, k);
    c.a *= smoothstep(0.0, 0.25, k);
    float facing = smoothstep(0.34, -0.34, p.z);
    // The lights come on from the star down.
    float lit = smoothstep(0.0, 0.18, uT - (${float(LIT)} + (1.0 - h) * 0.55));
    if (aK < 0.5) {
      float tw = 0.62 + 0.38 * sin(uT * (2.0 + rnd * 4.0) + rnd * 90.0);
      c.a *= mix(0.12, 1.0, facing) * tw * (0.62 + 0.6 * lit);
      // Tips catch the light, the inside stays deep.
      c.rgb *= 0.45 + 0.95 * aA.z * aA.z;
    } else if (aK < 1.5) {
      vKind = 1.0;
      size *= mix(0.35, 1.0, lit) * (1.0 + 0.6 * lit * exp(-9.0 * max(uT - ${float(LIT)} - (1.0 - h) * 0.55, 0.0)));
      c.rgb *= mix(0.4, 1.0 + 0.25 * sin(uT * 3.0 + rnd * 50.0), lit);
      c.a *= smoothstep(0.02, 0.4, facing);
    } else {
      float run = pow(0.5 + 0.5 * sin(h * 42.0 + uT * 7.0), 6.0);
      c.a *= mix(0.06, 0.62, facing) * (0.35 + 0.35 * lit + 1.1 * run * lit);
      size *= 1.0 + 0.8 * run * lit;
    }
    // The burst.
    float e = 1.0 - pow(1.0 - uOut, 2.6);
    p += vec3(cos(a), 0.0, sin(a)) * e * (0.35 + 1.5 * fract(rnd * 7.7));
    p.y += e * (fract(rnd * 13.3) - 0.25) * 0.9 - uOut * uOut * 0.7;
    c.a *= 1.0 - smoothstep(0.25, 0.95, uOut);
  } else if (aK < 3.5) {
    float a = aA.y + spin * 0.5, r = 0.06 + aA.z * 0.72;
    float k = smoothstep(0.0, 0.8, uT - 0.25 - aA.z * 0.5);
    p = vec3(cos(a) * r * k, -0.035 + 0.012 * sin(rnd * 60.0 + uT), sin(a) * r * k);
    c.a *= k * (1.0 - aA.z) * 0.6 * (1.0 - smoothstep(0.1, 0.7, uOut));
  } else if (aK < 4.5) {
    // aA.x: how far behind the head
    float h = clamp((uT - aA.x * 0.34 - ${float(CLIMB)}) / ${float(CLIMB_S)}, 0.0, 1.0);
    p = spiral(h, spin) + (vec3(aA.y / TAU, aA.z, rnd) - 0.5) * 0.10 * aA.x;
    p.y -= aA.x * aA.x * 0.03;
    float live = step(${float(CLIMB)}, uT - aA.x * 0.34) * (1.0 - smoothstep(0.0, 0.3, uT - ${float(LIT)} - 0.05));
    c.a *= live * pow(1.0 - aA.x, 1.5);
    size *= 1.0 + 2.5 * pow(1.0 - aA.x, 12.0);
  } else {
    float life = (uT - ${float(LIT)}) / (0.9 + rnd * 0.9);
    float y = aA.x * 2.0 - 1.0, q = sqrt(1.0 - y * y);
    float s = (0.25 + 0.55 * aA.z) * (1.0 - exp(-3.2 * max(life, 0.0)));
    p = vec3(cos(aA.y) * q, y, sin(aA.y) * q) * s + vec3(0.0, 1.05 - 0.35 * life * life, 0.0);
    c.a *= step(0.0, life) * pow(clamp(1.0 - life, 0.0, 1.0), 1.4);
  }
  // Seen from a little above.
  float near = 3.2 / (3.2 + p.z);
  vec2 s = uTree.xy + vec2(p.x, -(p.y - 0.42) - 0.42 - p.z * 0.17) * uTree.z * mix(1.0, near, 0.9);
  gl_Position = clip(s);
  float px = size * near * uTree.z / 430.0;
  gl_PointSize = max(px, 1.1) * uDpr * 2.6;
  vCol = c;
}
`;

const STAR_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP; // y down
uniform float uAge, uTime, uAlpha;
out vec4 frag;
float star(vec2 p, float r, float rf) {
  const vec2 k1 = vec2(0.809016994, -0.587785252), k2 = vec2(-0.809016994, -0.587785252);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}
void main() {
  vec2 p = vec2(vP.x, -vP.y);
  float pop = 1.0 + 0.9 * exp(-5.0 * uAge) * cos(uAge * 13.0);
  float R = 0.155 * smoothstep(0.0, 0.10, uAge) * pop + 1e-4;
  float r = length(p), a = atan(p.x, p.y);
  float d = star(p, R, 0.46);
  float body = smoothstep(0.006, -0.006, d);
  // Ten facets, lit from the upper left.
  float f = mod(a, 1.2566371);
  float facet = f < 0.6283185 ? 0.0 : 1.0;
  vec3 gold = mix(vec3(1.0, 0.72, 0.20), vec3(1.0, 0.95, 0.70), facet);
  gold += 0.35 * exp(-r * r / (R * R) * 7.0);
  float burst = exp(-uAge * 2.6);
  float halo = (0.020 / (r * r + 0.018)) * (0.30 + 1.0 * burst);
  float beams = pow(abs(cos(a * 2.5 + uTime * 0.12)), 26.0) + 0.6 * pow(abs(cos(a * 4.0 - uTime * 0.2)), 40.0);
  beams *= exp(-r * 5.0) * (0.55 + 1.6 * burst);
  float ring = exp(-pow((r - uAge * 1.15) * 26.0, 2.0)) * exp(-uAge * 3.2) * 0.8;
  float edge = smoothstep(1.0, 0.55, r);
  vec3 light = vec3(1.0, 0.80, 0.42) * (halo + beams + ring) * edge;
  frag = vec4(gold * body + light * (1.0 - body * 0.6), body) * uAlpha;
}
`;

const PLAIN_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uTex;
uniform float uAlpha;
out vec4 frag;
void main() { frag = texture(uTex, vP * 0.5 + 0.5) * uAlpha; }
`;

const GIFTS_W = 560, GIFTS_H = 120;
function paintGifts(ctx: CanvasRenderingContext2D) {
  // x, width, height, paper, its shade, ribbon
  const boxes: [number, number, number, string, string, string][] = [
    [60, 78, 58, "#7c5cff", "#4326b5", "#ffe08a"],
    [146, 66, 80, "#ff4056", "#a80f2c", "#fff1d0"],
    [350, 60, 84, "#12b886", "#066049", "#ffd25e"],
    [414, 86, 60, "#ffb930", "#b86a08", "#e0263c"],
    [214, 92, 46, "#2d8cff", "#1247a8", "#ffffff"],
    [306, 50, 38, "#ff5fb0", "#a81f6c", "#fff1d0"],
  ];
  for (const [x, w, h, paper, shade, ribbon] of boxes) {
    const top = GIFTS_H - 6 - h;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, paper);
    g.addColorStop(1, shade);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, top, w, h, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(x - 3, top, w + 6, h * 0.2);
    ctx.fillStyle = ribbon;
    ctx.fillRect(x + w / 2 - 5, top, 10, h);
    ctx.strokeStyle = ribbon;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x + w / 2 - 10, top - 7, 10, 6, 0.5, 0, 7);
    ctx.moveTo(x + w / 2 + 20, top - 7);
    ctx.ellipse(x + w / 2 + 10, top - 7, 10, 6, -0.5, 0, 7);
    ctx.stroke();
  }
}

const BAUBLES = ["#ff3b4e", "#ffc247", "#4dd8ff", "#ff5fb0", "#ff3b4e", "#ffe08a", "#8f7bff"];
const GREENS = ["#0c9a3c", "#16c04e", "#078034", "#37e06a", "#0fa45a"];

export default function christmas(kit: Kit): Film {
  const { gl } = kit;
  const prog = kit.program(TREE_VERT, POINT_FRAG, "tree");
  const starProg = kit.program(RECT_VERT, STAR_FRAG, "star");
  const R = Math.random;
  const pick = (list: string[]) => rgb(list[Math.floor(R() * list.length)]);
  const lights: number[] = [];
  const glass: number[] = [];
  const put = (to: number[], a: number[], colour: number[], size: number, kind: number) => to.push(...a, ...colour, size, kind);

  for (let i = 0; i < 9000; i++) {
    const h = 1 - Math.sqrt(R()); // more where the tree is wider
    put(lights, [h * 0.985, R() * 6.2832, 0.25 + 0.75 * Math.pow(R(), 0.45), R()], pick(GREENS), 1.7 + R() * 2.1, 0);
  }
  // Fairy lights, sitting on the tips.
  for (let i = 0; i < 340; i++) {
    const h = 1 - Math.sqrt(R());
    put(lights, [h * 0.97, R() * 6.2832, 1.02, R()], pick(["#ffd27a", "#ffe9b8", "#ffb84d"]), 4.2 + R() * 2.4, 0);
  }
  for (let i = 0; i < 1500; i++) put(lights, [i / 1500, 0, 1, R()], rgb("#ffbe4f"), 1.9, 2);
  for (let i = 0; i < 1100; i++) put(lights, [0, R() * 6.2832, Math.sqrt(R()), R()], rgb("#bcd8ff"), 1.2 + R() * 1.4, 3);
  for (let i = 0; i < 260; i++) put(lights, [Math.pow(R(), 1.4), R() * 6.2832, R(), R()], rgb("#fff0c4"), 2.4 + R() * 2, 4);
  for (let i = 0; i < 520; i++) put(lights, [R(), R() * 6.2832, R(), R()], pick(["#ffd98a", "#fff4d6", "#ffb347"]), 2 + R() * 2.2, 5);
  // Baubles on a golden-angle spiral, so they never bunch up.
  for (let i = 0; i < 110; i++) {
    const h = 1 - Math.sqrt((i + 0.5) / 110);
    put(glass, [h * 0.93 + 0.01, i * 2.39996, 0.98, R()], pick(BAUBLES), 7.4 + R() * 3, 1);
  }
  const layout: [string, number][] = [["aA", 4], ["aB", 4], ["aK", 1]];
  const lightMesh = kit.mesh(prog, layout, lights);
  const glassMesh = kit.mesh(prog, layout, glass);
  const gifts = kit.picture(GIFTS_W, GIFTS_H, paintGifts);
  const plain = kit.program(RECT_VERT, PLAIN_FRAG, "presents");
  const snow = drift(kit, 320);
  const words = lettering(kit, ["#fffaf0", "#ffcf70"], "#ff9d3c");

  let tree = { x: 0, y: 0, h: 1 };
  return {
    hold: 5.4,
    still: 4.2,
    sky: { top: "#03060f", low: "#090d18", glow: "#131423", at: [0.5, 0.42] },
    resize() {
      const { w, h } = kit.size;
      const shape = kit.shape();
      if (shape === "strip") {
        tree = { x: w * 0.27, y: h * 0.9, h: h * 0.7 };
        words.place(w * 0.66, h * 0.52, w * 0.46, h * 0.62, true);
      } else if (shape === "wide") {
        tree = { x: w / 2, y: h * 0.675, h: h * 0.56 };
        words.place(w / 2, h * 0.86, w * 0.7, h * 0.2, false);
      } else {
        const tall = Math.min(h * 0.47, w * 1.12);
        tree = { x: w / 2, y: h * 0.13 + tall, h: tall };
        words.place(w / 2, h * 0.13 + tall + h * 0.19, w * 0.84, h * 0.24, true);
      }
    },
    draw({ t, out }) {
      snow(t, 0.075, 3.4, "#dcecff", 0.75 * smooth(0, 0.6, t) * (1 - smooth(0.3, 1, out)));
      kit.use(prog);
      gl.uniform1f(prog.u("uT"), t);
      gl.uniform1f(prog.u("uOut"), out);
      gl.uniform3f(prog.u("uTree"), tree.x, tree.y, tree.h);
      for (const m of [lightMesh, glassMesh]) {
        gl.bindVertexArray(m.vao);
        gl.drawArrays(gl.POINTS, 0, m.count);
      }
      // The presents hop out as the lights reach the foot of the tree.
      const age = t - LIT - 0.45;
      if (age > 0) {
        const s = 1 - Math.exp(-6 * age) * Math.cos(age * 14);
        const wide = tree.h * 0.86, tall = ((wide * GIFTS_H) / GIFTS_W) * s;
        kit.use(plain);
        gl.uniform1i(plain.u("uTex"), 0);
        gl.uniform1f(plain.u("uAlpha"), Math.min(1, age * 8) * (1 - smooth(0.2, 0.6, out)));
        gl.bindTexture(gl.TEXTURE_2D, gifts);
        kit.rect(plain, tree.x, tree.y + tree.h * 0.085 - tall / 2 + out * out * tree.h, wide, tall);
      }
      if (t > LIT) {
        kit.use(starProg);
        gl.uniform1f(starProg.u("uAge"), t - LIT);
        gl.uniform1f(starProg.u("uTime"), t);
        gl.uniform1f(starProg.u("uAlpha"), 1 - smooth(0, 0.45, out));
        const s = tree.h * 0.95 * (1 + 0.8 * out);
        kit.rect(starProg, tree.x, tree.y - tree.h * 1.05, s, s);
      }
      words.draw(smooth(LIT + 0.1, LIT + 1.35, t), 1 - smooth(0.1, 0.5, out));
    },
  };
}
