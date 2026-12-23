import { CLIP, drift, float, lettering, POINT_FRAG, RECT_VERT, rgb, smooth, type Film, type Kit } from "../show";

// Ramadan and the two Eids. A point of light draws the crescent, and lanterns
// swing down and light up one after another. Ramadan has a skyline of domes
// and minarets below; for Eid an eight-fold rosette opens behind the moon and
// it throws off a burst of gold.

const DRAW = 0.35; // the crescent starts
const DRAWN = DRAW + 1.15;
const LAMPS = 1.0; // the first lantern comes down

const MOON_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP; // y down
uniform float uT, uAlpha;
uniform vec3 uTint;
out vec4 frag;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vP * 2.2; // the moon has radius 1
  float a = 0.42; // leaning back
  p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  float outer = length(p) - 1.0, inner = 0.86 - length(p - vec2(0.36, -0.02));
  float d = max(outer, inner);
  float w = fwidth(d) + 1e-4;
  float body = smoothstep(w, -w, d);
  // Drawn from one horn to the other.
  float along = atan(p.y, -p.x) / 2.45 * 0.5 + 0.5;
  float head = clamp((uT - ${float(DRAW)}) / ${float(DRAWN - DRAW)}, 0.0, 1.0) * 1.25 - 0.1;
  float on = smoothstep(head, head - 0.10, along);
  float hot = on * smoothstep(head - 0.42, head, along) * (1.0 - smoothstep(${float(DRAWN)}, ${float(DRAWN + 0.5)}, uT));
  float grain = noise(p * 5.0) * 0.6 + noise(p * 13.0) * 0.4;
  float rim = smoothstep(-0.34, 0.0, outer);
  vec3 c = mix(uTint * 0.80, vec3(1.0, 0.98, 0.90), 0.35 + 0.65 * rim) * (0.80 + 0.28 * grain);
  c = mix(c, vec3(1.0, 0.96, 0.84) * 1.15, hot);
  float r = length(p);
  float full = smoothstep(${float(DRAWN - 0.4)}, ${float(DRAWN + 0.4)}, uT);
  float flash = exp(-3.0 * max(uT - ${float(DRAWN)}, 0.0)) * step(${float(DRAWN)}, uT);
  float edge = smoothstep(2.2, 1.2, r);
  float halo = exp(-max(d, 0.0) * 4.5) * (0.20 + 0.32 * full + 0.5 * flash) * mix(on, 1.0, full)
             + exp(-r * r * 0.9) * 0.10 * full;
  float point = exp(-pow(length(p - vec2(-cos((head - 0.5) * 4.9), sin((head - 0.5) * 4.9)) * 0.98) * 9.0, 1.3)) * step(${float(DRAW)}, uT) * (1.0 - smoothstep(0.95, 1.12, head));
  vec3 light = uTint * halo * edge + vec3(1.0, 0.9, 0.7) * point * 1.6;
  frag = vec4(c * body * on + light * (1.0 - body * on * 0.5), body * on) * uAlpha;
}
`;

// Straight lines at eighth turns, repeated at a few distances and cut to
// rings: the way a girih rosette is set out.
const ROSE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform float uAge, uOut;
uniform vec3 uTint, uTint2;
out vec4 frag;
const float PI = 3.14159265;
float rays(vec2 p, float off, float c) {
  // Eight lines, each at distance c from the middle: folded onto one eighth.
  float s = PI / 4.0, a = abs(mod(atan(p.y, p.x) + off + s * 0.5, s) - s * 0.5);
  float r = length(p), d = 1e3;
  for (int k = -2; k < 4; k++) d = min(d, abs(r * cos(a - s * float(k)) - c));
  return d;
}
void main() {
  float r = length(vP), a = uAge * 0.05;
  vec2 p = mat2(cos(a), -sin(a), sin(a), cos(a)) * vP;
  float w = fwidth(vP.x) * 1.1;
  float line = 0.0, soft = 0.0, d;
  d = rays(p, 0.0, 0.438);  if (r > 0.30 && r < 0.62) { line += smoothstep(w * 1.4, 0.0, d); soft += exp(-d * 60.0); }
  d = rays(p, PI / 8.0, 0.573); if (r > 0.62 && r < 0.86) { line += smoothstep(w * 1.4, 0.0, d) * 0.9; soft += exp(-d * 60.0); }
  d = rays(p, 0.0, 0.795);  if (r > 0.86 && r < 0.975) { line += smoothstep(w * 1.4, 0.0, d) * 0.8; soft += exp(-d * 60.0) * 0.7; }
  for (int i = 0; i < 3; i++) {
    float R = i == 0 ? 0.62 : i == 1 ? 0.86 : 0.975;
    d = abs(r - R);
    line += smoothstep(w * 1.4, 0.0, d) * 0.8; soft += exp(-d * 70.0) * 0.6;
  }
  float front = uAge * 0.95 - 0.02 + uOut * 0.4;
  float on = smoothstep(front, front - 0.16, r);
  float lead = on * smoothstep(front - 0.30, front, r) * exp(-uAge * 0.9);
  float shimmer = 0.75 + 0.25 * sin(atan(vP.y, vP.x) * 8.0 + r * 14.0 - uAge * 2.6);
  vec3 c = mix(uTint, uTint2, smoothstep(0.35, 0.95, r));
  float fade = smoothstep(1.0, 0.90, r) * (1.0 - smoothstep(0.0, 0.6, uOut));
  frag = vec4((c * (line * 0.62 + soft * 0.16) * shimmer + vec3(1.0, 0.92, 0.7) * lead * (line + soft * 0.4)) * on * fade, 0.0);
}
`;

const LAMP_VERT = /* glsl */ `#version 300 es
precision highp float;
in vec2 aPos;
uniform vec2 uView;
uniform vec4 uHang; // hook x, y; string length; angle
uniform vec2 uSize;
uniform float uGlowing;
out vec2 vP;
${CLIP}
void main() {
  vP = (aPos * 2.0 - 1.0) * (uGlowing > 0.5 ? 2.6 : 1.0);
  vec2 l = vec2(vP.x * uSize.x * 0.5, uHang.z + uSize.y * (0.5 + 0.5 * vP.y));
  float c = cos(uHang.w), s = sin(uHang.w);
  gl_Position = clip(uHang.xy + vec2(c * l.x - s * l.y, s * l.x + c * l.y));
}
`;
const LAMP_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uTex;
uniform float uGlowing, uLit, uAlpha;
uniform vec3 uTint;
out vec4 frag;
void main() {
  if (uGlowing > 0.5) {
    float r = length((vP - vec2(0.0, 0.12)) * vec2(0.62, 1.0));
    frag = vec4(uTint * (exp(-r * r * 2.4) * 0.55 + exp(-r * r * 14.0) * 0.5) * smoothstep(1.6, 0.9, r) * uLit * uAlpha, 0.0);
  } else {
    vec4 c = texture(uTex, vP * 0.5 + 0.5);
    frag = vec4(c.rgb * mix(0.26, 1.0, uLit), c.a) * uAlpha;
  }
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

const GOLD_VERT = /* glsl */ `#version 300 es
precision highp float;
in vec4 aA; // angle, speed, random, random
uniform vec2 uView;
uniform float uDpr, uAge, uAlpha;
uniform vec3 uMoon, uTint;
out vec4 vCol;
out float vKind;
${CLIP}
void main() {
  float life = clamp(uAge / (1.1 + aA.z * 1.5), 0.0, 1.0);
  float r = uMoon.z * (0.95 + (0.5 + 3.4 * aA.y) * (1.0 - exp(-2.6 * uAge)));
  vec2 s = uMoon.xy + vec2(cos(aA.x + uAge * 0.12), sin(aA.x + uAge * 0.12)) * r + vec2(0.0, uAge * uAge * 26.0);
  gl_Position = clip(s);
  gl_PointSize = (1.4 + 2.4 * aA.w * aA.w) * uDpr * 2.4;
  float tw = 0.6 + 0.4 * sin(uAge * (8.0 + aA.z * 9.0) + aA.w * 70.0);
  vCol = vec4(mix(uTint, vec3(1.0, 0.97, 0.88), aA.w), step(0.0, uAge) * pow(1.0 - life, 1.3) * tw * uAlpha);
  vKind = 0.0;
}
`;

// A fanous, in a box 100 wide and 170 tall, hanging from its top edge.
function paintLamp(ctx: CanvasRenderingContext2D, glass: string[]) {
  const metal = ctx.createLinearGradient(10, 0, 90, 0);
  metal.addColorStop(0, "#8a5a1c");
  metal.addColorStop(0.35, "#ffd98a");
  metal.addColorStop(0.6, "#d79a3c");
  metal.addColorStop(1, "#7a4c14");
  const shape = (style: string | CanvasGradient, path: () => void) => {
    ctx.beginPath();
    path();
    ctx.closePath();
    ctx.fillStyle = style;
    ctx.fill();
  };
  ctx.strokeStyle = metal;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(50, 10, 7, 0, 7);
  ctx.stroke();
  shape(metal, () => {
    ctx.moveTo(50, 14);
    ctx.bezierCurveTo(54, 28, 82, 30, 84, 54);
    ctx.lineTo(16, 54);
    ctx.bezierCurveTo(18, 30, 46, 28, 50, 14);
  });
  // The glass: wide at the shoulder, narrow at the foot, in three panes.
  const light = ctx.createRadialGradient(50, 92, 4, 50, 92, 62);
  light.addColorStop(0, "#fffbe6");
  light.addColorStop(0.3, glass[0]);
  light.addColorStop(1, glass[1]);
  shape(light, () => {
    ctx.moveTo(14, 58);
    ctx.lineTo(86, 58);
    ctx.lineTo(74, 132);
    ctx.lineTo(26, 132);
  });
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  for (const [a, b] of [[14, 26], [38, 42], [62, 58], [86, 74]]) {
    ctx.moveTo(a, 58);
    ctx.lineTo(b, 132);
  }
  // Pointed arches across the panes.
  for (const x of [28, 50, 72]) {
    ctx.moveTo(x - 10, 88);
    ctx.quadraticCurveTo(x - 9, 74, x, 67);
    ctx.quadraticCurveTo(x + 9, 74, x + 10, 88);
  }
  ctx.stroke();
  shape(metal, () => ctx.rect(10, 53, 80, 7));
  shape(metal, () => {
    ctx.moveTo(22, 131);
    ctx.lineTo(78, 131);
    ctx.lineTo(84, 146);
    ctx.lineTo(16, 146);
  });
  shape(metal, () => {
    ctx.moveTo(40, 146);
    ctx.lineTo(60, 146);
    ctx.lineTo(50, 166);
  });
}

// Domes and minarets along the bottom of the screen.
function paintSkyline(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const far = "#1b1d52", near = "#0a0b26";
  const dome = (x: number, r: number, base: number) => {
    ctx.moveTo(x - r, h);
    ctx.lineTo(x - r, base);
    ctx.bezierCurveTo(x - r * 1.22, base - r * 0.72, x - r * 0.42, base - r * 1.05, x, base - r * 1.62);
    ctx.bezierCurveTo(x + r * 0.42, base - r * 1.05, x + r * 1.22, base - r * 0.72, x + r, base);
    ctx.lineTo(x + r, h);
  };
  const minaret = (x: number, t: number, top: number) => {
    ctx.rect(x - t / 2, top, t, h - top);
    ctx.rect(x - t * 0.85, top + (h - top) * 0.2, t * 1.7, t * 0.45);
    ctx.rect(x - t * 0.8, top + (h - top) * 0.5, t * 1.6, t * 0.4);
    ctx.moveTo(x - t * 0.62, top + 1);
    ctx.quadraticCurveTo(x - t * 0.5, top - t * 0.9, x, top - t * 2.6);
    ctx.quadraticCurveTo(x + t * 0.5, top - t * 0.9, x + t * 0.62, top + 1);
  };
  const row = (colour: string, unit: number, shift: number, lift: number) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (let x = (shift % unit) - unit; x < w + unit; x += unit) {
      dome(x, unit * 0.21, h - lift - unit * 0.12);
      dome(x + unit * 0.33, unit * 0.11, h - lift * 0.8 - unit * 0.05);
      dome(x - unit * 0.33, unit * 0.11, h - lift * 0.8 - unit * 0.05);
      minaret(x + unit * 0.5, unit * 0.045, h - lift - unit * 0.52);
    }
    ctx.rect(0, h - lift * 0.8, w, h);
    ctx.fill("nonzero");
  };
  const unit = Math.min(w * 0.62, h * 1.25);
  row(far, unit * 0.8, w * 0.5 + unit * 0.4, h * 0.26);
  row(near, unit, w * 0.5, h * 0.12);
  // Lit windows along the near row.
  ctx.fillStyle = "#ffc765";
  for (let x = (w * 0.5) % (unit / 14); x < w; x += unit / 14) {
    const chance = Math.abs(Math.sin(x * 12.9898) * 43758.5) % 1;
    if (chance < 0.45) continue;
    const t = unit * 0.009, y = h - h * (chance > 0.72 ? 0.17 : 0.09);
    ctx.globalAlpha = chance;
    ctx.beginPath();
    ctx.moveTo(x - t, y + t * 3);
    ctx.lineTo(x - t, y);
    ctx.quadraticCurveTo(x - t, y - t * 1.4, x, y - t * 2);
    ctx.quadraticCurveTo(x + t, y - t * 1.4, x + t, y);
    ctx.lineTo(x + t, y + t * 3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

interface Look {
  sky: Film["sky"];
  moon: string;
  lamp: string; // glow
  glass: string[][];
  rose?: [string, string];
  words: [string, string];
}

const LOOKS: Record<"ramadan" | "eid-fitr" | "eid-adha", Look> = {
  ramadan: {
    sky: { top: "#070824", low: "#130e3c", glow: "#1f1550", at: [0.5, 0.55] },
    moon: "#ffd48a",
    lamp: "#ffa63d",
    glass: [["#ffc14f", "#d9541e"], ["#7fe6d2", "#12706e"], ["#ff9db0", "#9c2352"]],
    words: ["#ffffff", "#ffd793"],
  },
  "eid-fitr": {
    sky: { top: "#03140f", low: "#041c14", glow: "#083a28", at: [0.5, 0.36] },
    moon: "#ffd070",
    lamp: "#ffb545",
    glass: [["#ffcf63", "#c96a12"], ["#8ff0c0", "#0e7a52"]],
    rose: ["#ffcf6e", "#3fe0a0"],
    words: ["#fffdf2", "#ffcf6e"],
  },
  "eid-adha": {
    sky: { top: "#0a0718", low: "#1c0b22", glow: "#431634", at: [0.5, 0.36] },
    moon: "#ffdca0",
    lamp: "#ffab6a",
    glass: [["#ffd08a", "#b8451e"], ["#c9b2ff", "#4a35a8"]],
    rose: ["#ffd48a", "#ff7fa8"],
    words: ["#fffaf5", "#ffc78e"],
  },
};

export default function moon(kit: Kit): Film {
  const { gl, holiday } = kit;
  const look = LOOKS[holiday.id as keyof typeof LOOKS];
  const eid = !!look.rose;
  const moonProg = kit.program(RECT_VERT, MOON_FRAG, "moon");
  const lampProg = kit.program(LAMP_VERT, LAMP_FRAG, "lantern");
  const plain = kit.program(RECT_VERT, PLAIN_FRAG, "skyline");
  const roseProg = eid ? kit.program(RECT_VERT, ROSE_FRAG, "rosette") : null;
  const goldProg = kit.program(GOLD_VERT, POINT_FRAG, "gold");
  const R = Math.random;
  const gold = kit.mesh(goldProg, [["aA", 4]], Array.from({ length: 620 }, () => [R() * 6.2832, R(), R(), R()]).flat());
  const stars = drift(kit, 240);
  const words = lettering(kit, look.words, "#ffb14d");
  const lampQuad = kit.mesh(lampProg, [["aPos", 2]], [0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]);
  const lampTex = look.glass.map((g) =>
    kit.picture(150, 255, (ctx) => {
      ctx.scale(1.5, 1.5);
      paintLamp(ctx, g);
    })
  );
  const cord = kit.picture(4, 4, (ctx) => {
    ctx.fillStyle = "#c08a3a";
    ctx.fillRect(0, 0, 4, 4);
  });

  let m = { x: 0, y: 0, r: 1 };
  let lamps: { x: number; drop: number; size: number }[] = [];
  let town: WebGLTexture | undefined;
  let townH = 0;
  return {
    hold: 5.4,
    still: 4.4,
    sky: look.sky,
    resize() {
      const { w, h } = kit.size;
      const shape = kit.shape();
      if (shape === "strip") {
        m = { x: w * 0.25, y: h * 0.45, r: h * 0.24 };
        words.place(w * 0.66, h * (eid ? 0.52 : 0.44), w * 0.44, h * 0.6, true);
        lamps = [[0.05, 0.16, 0.2], [0.42, 0.06, 0.17], [0.94, 0.3, 0.2]].map(([x, drop, size]) => ({ x: x * w, drop: drop * h, size: size * h }));
      } else if (shape === "wide") {
        m = { x: w / 2, y: h * 0.33, r: h * 0.17 };
        words.place(w / 2, h * (eid ? 0.76 : 0.7), w * 0.7, h * 0.25, false);
        lamps = [[0.1, 0.3, 0.13], [0.22, 0.12, 0.11], [0.33, 0.24, 0.09], [0.68, 0.17, 0.1], [0.79, 0.32, 0.12], [0.91, 0.14, 0.13]].map(
          ([x, drop, size]) => ({ x: x * w, drop: drop * h, size: size * h })
        );
      } else {
        m = { x: w / 2, y: h * 0.35, r: Math.min(w * 0.235, h * 0.135) };
        words.place(w / 2, h * (eid ? 0.7 : 0.655), w * 0.84, h * 0.25, true);
        const s = Math.min(w * 0.27, h * 0.13);
        lamps = [[0.12, 0.17, 1], [0.32, 0.07, 0.8], [0.67, 0.1, 0.85], [0.88, 0.21, 1]].map(([x, drop, k]) => ({ x: x * w, drop: drop * h, size: k * s }));
      }
      if (!eid) {
        townH = h * (shape === "strip" ? 0.3 : 0.2);
        town = kit.picture(w, townH, (ctx) => paintSkyline(ctx, w, townH), town);
      }
    },
    draw({ t, out }) {
      const { w, h } = kit.size;
      const gone = smooth(0.05, 0.7, out);
      stars(t * 0.4, eid ? -0.03 : 0.004, 2.5, eid ? look.moon : "#dfe6ff", 0.7 * smooth(0, 0.8, t) * (1 - gone));

      if (roseProg && look.rose && t > DRAWN - 0.45) {
        kit.use(roseProg);
        gl.uniform1f(roseProg.u("uAge"), t - DRAWN + 0.45);
        gl.uniform1f(roseProg.u("uOut"), out);
        gl.uniform3f(roseProg.u("uTint"), ...rgb(look.rose[0]));
        gl.uniform3f(roseProg.u("uTint2"), ...rgb(look.rose[1]));
        const s = m.r * 5.1 * (1 + 0.7 * out * out);
        kit.rect(roseProg, m.x, m.y, s, s);
      }

      if (town) {
        kit.use(plain);
        gl.uniform1i(plain.u("uTex"), 0);
        gl.uniform1f(plain.u("uAlpha"), 1 - gone);
        gl.bindTexture(gl.TEXTURE_2D, town);
        const up = 1 - Math.pow(1 - smooth(0.2, 1.5, t), 2);
        // Kept clear of the browser's own bars, which cover the canvas's foot.
        const floor = Math.min(h, window.innerHeight);
        kit.rect(plain, w / 2, floor - townH / 2 + (1 - up) * townH + out * out * townH, w, townH + 1);
      }

      kit.use(moonProg);
      gl.uniform1f(moonProg.u("uT"), t);
      gl.uniform1f(moonProg.u("uAlpha"), 1 - gone);
      gl.uniform3f(moonProg.u("uTint"), ...rgb(look.moon));
      const s = m.r * 4.4 * (1 + 0.25 * out);
      kit.rect(moonProg, m.x, m.y - out * out * h * 0.12, s, s);

      kit.use(goldProg);
      gl.uniform1f(goldProg.u("uAge"), t - DRAWN);
      gl.uniform1f(goldProg.u("uAlpha"), (eid ? 0.95 : 0.5) * (1 - gone));
      gl.uniform3f(goldProg.u("uMoon"), m.x, m.y, m.r);
      gl.uniform3f(goldProg.u("uTint"), ...rgb(look.moon));
      gl.bindVertexArray(gold.vao);
      gl.drawArrays(gl.POINTS, 0, gold.count);

      lamps.forEach((l, i) => {
        const age = t - LAMPS - i * 0.16;
        if (age < 0) return;
        const fall = 1 - Math.exp(-4.2 * age) * Math.cos(age * 8);
        const y = (fall - 1) * (l.drop + l.size * 1.2) - out * out * h * 0.6;
        const swing = Math.sin(age * 2.3 + i) * (0.035 + 0.26 * Math.exp(-1.3 * age));
        const lit = smooth(0.65, 0.95, age) * (0.93 + 0.07 * Math.sin(t * 9 + i * 5));
        kit.use(lampProg);
        gl.uniform1i(lampProg.u("uTex"), 0);
        gl.uniform1f(lampProg.u("uAlpha"), 1 - gone);
        gl.uniform3f(lampProg.u("uTint"), ...rgb(look.lamp));
        gl.bindVertexArray(lampQuad.vao);
        const part = (len: number, wide: number, tall: number, tex: WebGLTexture, on: number, glowing: number) => {
          gl.uniform4f(lampProg.u("uHang"), l.x, y - 20, len, swing);
          gl.uniform2f(lampProg.u("uSize"), wide, tall);
          gl.uniform1f(lampProg.u("uLit"), on);
          gl.uniform1f(lampProg.u("uGlowing"), glowing);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        };
        const wide = (l.size * 100) / 170;
        part(-h, 1.4, h + 20 + l.drop, cord, 0.7, 0);
        part(l.drop + 18, wide, l.size, lampTex[i % lampTex.length], lit, 1);
        part(l.drop + 18, wide, l.size, lampTex[i % lampTex.length], lit, 0);
      });

      words.draw(smooth(DRAWN + 0.15, DRAWN + 1.4, t), 1 - smooth(0.1, 0.5, out));
    },
  };
}
