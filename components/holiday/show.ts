import { compile } from "@/components/space/gl";
import type { Holiday } from "@/lib/holidays";

// Runs one holiday film (films/*.ts) over the page. As with the phone intro,
// everything is drawn into a single canvas, so Chrome on Android has no page
// layers to drop pieces of.
//
// Positions are CSS px with y down. Output is premultiplied: light has no
// alpha of its own, so it adds to whatever is behind it.

const NIGHT_S = 0.45; // the page going dark
const EXIT_S = 1.35;
const REVEAL_AT = 0.3; // how far into the exit the page starts to show
const STILL_S = 4; // reduced motion: one picture, faded in and out
const MAX_DPR = 2;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export interface Frame {
  t: number; // seconds since the film began
  out: number; // the exit, 0..1
}

export interface Film {
  hold: number; // when the exit starts, seconds
  still: number; // the moment to show for reduced motion
  sky: { top: string; low: string; glow: string; at: [number, number] };
  resize: () => void;
  draw: (f: Frame) => void;
}

export type Program = ReturnType<typeof compile>;

export interface Kit {
  gl: WebGL2RenderingContext;
  holiday: Holiday;
  signature: string;
  display: string; // font family
  sans: string;
  size: { w: number; h: number; dpr: number };
  shape: () => "tall" | "wide" | "strip"; // phone, desktop, phone on its side
  program: (vs: string, fs: string, label: string) => Program;
  // Interleaved attributes; divisor 1 makes them per instance.
  mesh: (p: Program, layout: [string, number][], data: number[], divisor?: number) => Mesh;
  quads: (p: Program, layout: [string, number][], data: number[]) => Mesh;
  use: (p: Program) => void;
  rect: (p: Program, x: number, y: number, w: number, h: number) => void;
  picture: (w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void, old?: WebGLTexture) => WebGLTexture;
}

export interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
}

export const CLIP = /* glsl */ `
vec4 clip(vec2 s) { return vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, 0.0, 1.0); }
`;

// A rectangle, for one-off shapes and lettering. vP runs -1..1, y down.
export const RECT_VERT = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uView;
uniform vec4 uRect; // centre, half size
in vec2 aPos;
out vec2 vP;
${CLIP}
void main() {
  vP = aPos * 2.0 - 1.0;
  gl_Position = clip(uRect.xy + vP * uRect.zw);
}
`;

// Points of light (vKind 0) and glass baubles (vKind 1).
export const POINT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec4 vCol;
in float vKind;
out vec4 frag;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  if (vKind > 0.5) {
    // The ball fills the middle of the point, its glow the rest.
    float b = r / 0.62, body = smoothstep(1.0, 0.9, b);
    float shade = 0.45 + 0.55 * clamp(dot(vec2(-0.5, -0.65), p / 0.62) + 0.55, 0.0, 1.2);
    float shine = exp(-dot(p - vec2(-0.2, -0.25), p - vec2(-0.2, -0.25)) * 45.0);
    float glow = (1.0 - body) * pow(1.0 - r, 2.0) * 0.9;
    vec3 c = vCol.rgb * shade * body + vec3(1.0, 0.97, 0.9) * shine * body * 0.9;
    frag = vec4(c + vCol.rgb * glow, body) * vCol.a;
  } else {
    float core = exp(-r * r * 9.0) + 0.35 * pow(1.0 - r, 2.0);
    frag = vec4(vCol.rgb * core * vCol.a, 0.0);
  }
}
`;

// Things drifting through the air: snow falling, or gold dust rising.
export const DRIFT_VERT = /* glsl */ `#version 300 es
precision highp float;
in vec4 aA; // x, y, depth 0..1, random
uniform vec2 uView;
uniform float uDpr, uT, uFall, uAlpha, uSize;
uniform vec3 uTint;
out vec4 vCol;
out float vKind;
${CLIP}
void main() {
  float near = 0.35 + 0.65 * aA.z;
  float y = fract(aA.y + uT * uFall * near);
  float x = fract(aA.x + sin(uT * (0.5 + aA.w) + aA.w * 40.0) * 0.018 + uT * 0.012 * near);
  gl_Position = clip(vec2(x * 1.1 - 0.05, y * 1.1 - 0.05) * uView);
  gl_PointSize = uSize * (0.6 + 1.9 * aA.z * aA.z) * uDpr;
  vCol = vec4(uTint, uAlpha * (0.35 + 0.65 * aA.z) * (0.75 + 0.25 * sin(uT * 3.0 + aA.w * 60.0)));
  vKind = 0.0;
}
`;

const SKY_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform vec3 uTop, uLow, uGlow;
uniform vec2 uAt;
uniform float uAlpha, uAspect;
out vec4 frag;
void main() {
  vec2 p = vP * 0.5 + 0.5, d = (p - uAt) * vec2(uAspect, 1.0);
  vec3 c = mix(uTop, uLow, smoothstep(0.0, 1.0, p.y)) + uGlow * exp(-dot(d, d) * 5.0);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 128.0;
  frag = vec4(max(c, 0.0), 1.0) * uAlpha;
}
`;

const TEXT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uTex;
uniform float uReveal, uAlpha;
uniform vec3 uHot;
out vec4 frag;
void main() {
  vec2 uv = vP * 0.5 + 0.5;
  vec4 c = texture(uTex, uv);
  float x = uReveal * 1.4 - uv.x - uv.y * 0.12;
  float on = smoothstep(0.0, 0.1, x);
  float hot = on * (1.0 - smoothstep(0.04, 0.34, x));
  float sheen = exp(-pow((x - 0.95) * 7.0, 2.0)) * 0.35; // one glint, later
  frag = vec4(mix(c.rgb, uHot * c.a, hot) + c.a * sheen, c.a) * on * uAlpha;
}
`;

// A number as GLSL wants it: 2.0, never 2.
export const float = (n: number) => n.toFixed(4);

export const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// The greeting itself, as large as fits. `fill` is top and bottom colour.
export function lettering(kit: Kit, fill: [string, string], hot: string) {
  const { gl } = kit;
  const prog = kit.program(RECT_VERT, TEXT_FRAG, "lettering");
  let tex: WebGLTexture | undefined;
  let box = { x: 0, y: 0, w: 1, h: 1 };
  return {
    // Fitted into a box around a centre.
    place(x: number, y: number, maxW: number, maxH: number, stacked: boolean) {
      const lines = stacked ? kit.holiday.greeting : [kit.holiday.greeting.join(" ")];
      const probe = document.createElement("canvas").getContext("2d")!;
      probe.font = `800 100px ${kit.display}`;
      const widest = Math.max(...lines.map((l) => probe.measureText(l).width));
      const { native } = kit.holiday;
      const tall = lines.length * 1.04 + 0.62 + (native ? 0.72 : 0); // in font sizes, signature included
      const size = Math.min((maxW / widest) * 100, maxH / tall);
      const w = (widest / 100) * size * 1.06;
      const h = size * tall;
      box = { x, y, w, h };
      tex = kit.picture(w, h, (ctx) => {
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.font = `800 ${size}px ${kit.display}`;
        lines.forEach((line, i) => {
          const base = size * (0.84 + i * 1.04);
          const g = ctx.createLinearGradient(0, base - size * 0.75, 0, base + size * 0.1);
          g.addColorStop(0, fill[0]);
          g.addColorStop(1, fill[1]);
          ctx.fillStyle = g;
          ctx.fillText(line, w / 2, base);
        });
        if (native) {
          ctx.font = `600 ${size * 0.5}px ${kit.sans}, "Noto Naskh Arabic", "Segoe UI", sans-serif`;
          ctx.direction = "rtl";
          ctx.fillStyle = fill[1];
          ctx.fillText(native, w / 2, size * (0.84 + (lines.length - 1) * 1.04 + 0.82));
          ctx.direction = "ltr";
        }
        const small = Math.max(13, Math.min(20, size * 0.3));
        ctx.font = `500 ${small}px ${kit.sans}`;
        ctx.fillStyle = "#dbe3f0";
        ctx.fillText(kit.signature, w / 2, h - small * 0.45);
      }, tex);
    },
    draw(reveal: number, alpha: number) {
      if (!tex || alpha <= 0 || reveal <= 0) return;
      kit.use(prog);
      gl.uniform1i(prog.u("uTex"), 0);
      gl.uniform1f(prog.u("uReveal"), reveal);
      gl.uniform1f(prog.u("uAlpha"), alpha);
      gl.uniform3f(prog.u("uHot"), ...rgb(hot));
      gl.bindTexture(gl.TEXTURE_2D, tex);
      kit.rect(prog, box.x, box.y, box.w, box.h);
    },
  };
}

// Snow or dust, `count` specks.
export function drift(kit: Kit, count: number) {
  const { gl } = kit;
  const prog = kit.program(DRIFT_VERT, POINT_FRAG, "drift");
  const mesh = kit.mesh(prog, [["aA", 4]], Array.from({ length: count * 4 }, Math.random));
  return (t: number, fall: number, size: number, tint: string, alpha: number) => {
    if (alpha <= 0) return;
    kit.use(prog);
    gl.uniform1f(prog.u("uT"), t);
    gl.uniform1f(prog.u("uFall"), fall);
    gl.uniform1f(prog.u("uSize"), size);
    gl.uniform1f(prog.u("uAlpha"), alpha);
    gl.uniform3f(prog.u("uTint"), ...rgb(tint));
    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.POINTS, 0, mesh.count);
  };
}

export interface ShowOptions {
  canvas: HTMLCanvasElement;
  holiday: Holiday;
  signature: string;
  still: boolean; // reduced motion
  film: (kit: Kit) => Film;
  onDark: () => void; // the page is hidden
  onReveal: () => void; // the page is coming back
  onDone: () => void;
}

// Throws when WebGL2 is missing or a shader does not compile.
export function startShow(o: ShowOptions) {
  const { canvas } = o;
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error("WebGL2 is not available");
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const css = getComputedStyle(document.documentElement);
  const family = (name: string) => css.getPropertyValue(name).trim() || "sans-serif";
  const size = { w: 1, h: 1, dpr: 1 };

  const attach = (p: Program, layout: [string, number][], data: number[], divisor: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const stride = layout.reduce((n, [, k]) => n + k, 0);
    let at = 0;
    for (const [name, k] of layout) {
      const loc = gl.getAttribLocation(p.prog, name);
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, k, gl.FLOAT, false, stride * 4, at * 4);
        gl.vertexAttribDivisor(loc, divisor);
      }
      at += k;
    }
    return data.length / stride;
  };
  const corners = [0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1];

  const kit: Kit = {
    gl,
    holiday: o.holiday,
    signature: o.signature,
    display: family("--font-sora"),
    sans: family("--font-geist-sans"),
    size,
    shape: () => (size.h < 480 && size.w > size.h * 1.3 ? "strip" : size.w > size.h * 0.95 ? "wide" : "tall"),
    program: (vs, fs, label) => compile(gl, vs, fs, label),
    mesh: (p, layout, data, divisor = 0) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      return { vao, count: attach(p, layout, data, divisor) };
    },
    quads: (p, layout, data) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      attach(p, [["aPos", 2]], corners, 0);
      return { vao, count: attach(p, layout, data, 1) };
    },
    use: (p) => {
      gl.useProgram(p.prog);
      gl.uniform2f(p.u("uView"), size.w, size.h);
      gl.uniform1f(p.u("uDpr"), size.dpr);
    },
    rect: (p, x, y, w, h) => {
      gl.uniform4f(p.u("uRect"), x, y, w / 2, h / 2);
      gl.bindVertexArray(unit.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
    picture: (w, h, paint, old) => {
      const c = document.createElement("canvas");
      const sharp = Math.min(window.devicePixelRatio || 1, 3);
      c.width = Math.ceil(w * sharp);
      c.height = Math.ceil(h * sharp);
      const ctx = c.getContext("2d")!;
      ctx.scale(c.width / w, c.height / h);
      paint(ctx);
      const tex = old ?? gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    },
  };
  const sky = kit.program(RECT_VERT, SKY_FRAG, "night");
  const unit = kit.mesh(sky, [["aPos", 2]], corners);

  let film: Film | null = null;
  let quality = 1;
  const resize = () => {
    size.w = canvas.clientWidth || window.innerWidth;
    size.h = canvas.clientHeight || window.innerHeight;
    size.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR) * quality;
    canvas.width = Math.round(size.w * size.dpr);
    canvas.height = Math.round(size.h * size.dpr);
    film?.resize();
  };

  let time = 0, leaving = -1;
  let dark = false, revealed = false, done = false;

  const draw = (t: number, out: number, night: number) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    const s = film!.sky;
    kit.use(sky);
    gl.uniform3f(sky.u("uTop"), ...rgb(s.top));
    gl.uniform3f(sky.u("uLow"), ...rgb(s.low));
    gl.uniform3f(sky.u("uGlow"), ...rgb(s.glow));
    gl.uniform2f(sky.u("uAt"), ...s.at);
    gl.uniform1f(sky.u("uAspect"), size.w / size.h);
    gl.uniform1f(sky.u("uAlpha"), night);
    kit.rect(sky, size.w / 2, size.h / 2, size.w, size.h);
    film!.draw({ t, out });
  };

  const step = (dt: number) => {
    time += dt;
    const hold = o.still ? STILL_S : film!.hold;
    if (leaving < 0 && time > hold) leaving = time;
    const out = leaving < 0 ? 0 : clamp01((time - leaving) / (o.still ? 0.5 : EXIT_S));
    const night = smooth(0, NIGHT_S, time) * (1 - smooth(REVEAL_AT, 0.85, out));
    if (o.still) {
      canvas.style.opacity = String(Math.min(smooth(0, NIGHT_S, time), 1 - out));
      draw(film!.still, 0, 1);
    } else draw(time, out, night);
    if (!dark && time > NIGHT_S) {
      dark = true;
      if (leaving < 0) o.onDark();
    }
    if (!revealed && out > REVEAL_AT * 0.6) {
      revealed = true;
      o.onReveal();
    }
    if (out >= 1 && !done) {
      done = true;
      o.onDone();
    }
  };

  // Frame loop with the same kind of governor as the sky.
  let raf = 0, last = 0, slow = 0, frames = 0, dead = false;
  const loop = (now: number) => {
    const dt = last ? now - last : 0;
    last = now;
    frames++;
    if (dt > 24 && dt < 200) slow++;
    if (frames >= 30) {
      if (slow > 12 && quality > 0.5) {
        quality = Math.max(0.5, quality * 0.75);
        resize(); // clears the canvas; the draw below fills it in this frame
      }
      frames = slow = 0;
    }
    step(Math.min(dt, 50) / 1000);
    if (!done) raf = requestAnimationFrame(loop);
  };

  const finish = () => {
    if (dead || done) return;
    done = true;
    cancelAnimationFrame(raf);
    if (!revealed) o.onReveal();
    o.onDone();
  };

  // The lettering needs its fonts, but not for long.
  Promise.race([
    Promise.all([
      document.fonts.load(`800 40px ${kit.display}`),
      document.fonts.load(`500 16px ${kit.sans}`),
    ]).catch(() => null),
    new Promise((r) => setTimeout(r, 700)),
  ]).then(() => {
    if (dead) return;
    try {
      film = o.film(kit);
      resize();
      raf = requestAnimationFrame(loop);
    } catch (err) {
      console.error("Holiday greeting failed:", err);
      finish();
    }
  });

  const onLost = (e: Event) => {
    e.preventDefault();
    finish();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  window.addEventListener("resize", resize);

  return {
    leave: () => {
      if (!film) finish();
      else if (leaving < 0) leaving = time;
    },
    destroy: () => {
      dead = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("resize", resize);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
