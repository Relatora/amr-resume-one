import { getImageProps } from "next/image";
import type { ProjectEntry } from "@/lib/types";
import { accentAt } from "@/components/intro/transitions";
import { compile } from "@/components/space/gl";
import { mapSize, traceDisk } from "@/components/space/gargantua";
import { VERT } from "@/components/space/shaders";
import {
  BACK_FRAG,
  CARD_FRAG,
  CARD_VERT,
  HOLE_FRAG,
  PORTAL_FRAG,
  STAR_FRAG,
  STAR_VERT,
  TEXT_FRAG,
} from "./shaders";

// The phone intro's film. A black hole ignites, the projects burst out of it
// onto an orbit and take turns at the front, then everything falls back in
// and the viewer follows: the shadow grows past the screen's edges, and the
// page is on the other side of it.
//
// Nothing here knows how many projects there are or what they are called.
// Places on the orbit, timing, colours and lettering all follow from the
// list, and the turns share a fixed length of time, so a longer list makes
// each turn shorter and not the intro longer.

const OPEN_S = 1.35; // hole and title, before the projects may launch
const WAIT_S = 1.3; // extra time to wait for pictures on a slow connection
const SHOW_S = 5.2; // all the turns together ...
const TURN_MAX_S = 1; // ... but no single turn longer than this
const LAUNCH_S = 0.95; // one card's way out of the hole
const SWALLOW_S = 0.75; // everything falling back in
const DIVE_S = 1.05; // through the hole
const SLOTS = 7; // places on the orbit; with more projects the rest wait inside
const STARS = 900;
const MAX_DPR = 2;
const CARD_PAD = 36; // room for a card's glow, CSS px

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

interface Layout {
  beside: boolean; // the words stand beside the card, not under it
  hole: { x: number; y: number; r: number };
  front: { x: number; y: number }; // the front card's centre
  card: { w: number; h: number };
  text: { w: number; h: number; dx: number; dy: number };
  title: { w: number; h: number; x: number; y: number };
}

function layOut(w: number, h: number): Layout {
  const wide = w > h * 1.15;
  if (wide) {
    // Sideways: the words stand beside the card.
    const cw = Math.min(w * 0.36, h * 0.52 * 1.6, 560);
    const tw = Math.min(w * 0.38, 420);
    const x = (w - cw - 28 - tw) / 2 + cw / 2;
    return {
      beside: true,
      hole: { x: w / 2, y: h * 0.23, r: Math.min(w * 0.08, h * 0.115) },
      front: { x, y: h * 0.62 },
      card: { w: cw, h: cw / 1.6 },
      text: { w: tw, h: 150, dx: cw / 2 + 28 + tw / 2, dy: h * 0.06 },
      title: { w: w * 0.5, h: h * 0.34, x: w / 2, y: h * 0.7 },
    };
  }
  const cw = Math.min(w * 0.82, h * 0.3 * 1.6, 620);
  const ch = cw / 1.6;
  return {
    beside: false,
    hole: { x: w / 2, y: h * 0.31, r: Math.min(w * 0.135, h * 0.12) },
    front: { x: w / 2, y: h * 0.575 },
    card: { w: cw, h: ch },
    text: { w: cw, h: 150, dx: 0, dy: ch / 2 + 16 + 75 },
    title: { w: w * 0.86, h: w * 0.3, x: w / 2, y: h * 0.6 },
  };
}

// ---- lettering --------------------------------------------------------------

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, most: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > most) {
    lines.length = most;
    let last = lines[most - 1];
    while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1).trimEnd();
    lines[most - 1] = `${last}…`;
  }
  return lines;
}

function sheet(w: number, h: number, dpr: number) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const ctx = c.getContext("2d")!;
  ctx.scale(c.width / w, c.height / h);
  return { c, ctx };
}

function drawLabel(p: ProjectEntry, w: number, h: number, dpr: number, fonts: Fonts, middle: boolean) {
  const { c, ctx } = sheet(w, h, dpr);
  // The largest size at which the name fits on one line, or two at the least.
  let size = 36;
  const name = p.name.trim() || "Untitled";
  const setName = () => (ctx.font = `800 ${size}px ${fonts.display}`);
  for (setName(); size > 25 && ctx.measureText(name).width > w; setName()) size--;
  const names = wrap(ctx, name, w, 2);
  ctx.font = `400 16px ${fonts.sans}`;
  const lines = wrap(ctx, p.tagline ?? "", w, 3);
  const tall = names.length * size * 1.1 + 8 + lines.length * 22;
  let y = middle ? Math.max(0, (h - tall) / 2) : 0;
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  setName();
  for (const n of names) {
    ctx.fillText(n, 0, y);
    y += size * 1.1;
  }
  y += 8;
  ctx.font = `400 16px ${fonts.sans}`;
  ctx.fillStyle = "#c3cde0";
  for (const l of lines) {
    ctx.fillText(l, 0, y);
    y += 22;
  }
  return c;
}

function drawTitle(text: string, w: number, h: number, dpr: number, fonts: Fonts) {
  const { c, ctx } = sheet(w, h, dpr);
  ctx.font = `800 100px ${fonts.display}`;
  const size = Math.min((100 * w * 0.96) / ctx.measureText(text).width, h * 0.7);
  ctx.font = `800 ${size}px ${fonts.display}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f4f6fc";
  ctx.fillText(text, w / 2, h / 2);
  return c;
}

interface Fonts {
  display: string;
  sans: string;
}

// ---- pictures ---------------------------------------------------------------

// Loaded, decoded and scaled off the main thread where the browser can.
async function loadPicture(src: string, width: number): Promise<ImageBitmap | HTMLImageElement> {
  let url = src;
  try {
    url = getImageProps({ src, alt: "", width: 384, height: 240 }).props.src; // the 2x file, about 750 px
  } catch {
    // a host next/image is not set up for: use the picture as it is
  }
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  if (!img.naturalWidth) throw new Error(`empty picture: ${src}`);
  try {
    return await createImageBitmap(img, {
      resizeWidth: Math.min(width, img.naturalWidth),
      resizeQuality: "high",
    });
  } catch {
    return img;
  }
}

// ---- the scene --------------------------------------------------------------

export interface SceneOptions {
  canvas: HTMLCanvasElement;
  projects: ProjectEntry[];
  title: string;
  onSwallow: () => void; // everything starts falling back in
  onPortal: () => void; // the page is about to show through the hole
  onDone: () => void;
}

export interface Scene {
  leave: () => void;
  grab: () => void;
  drag: (dx: number) => void;
  release: () => void;
  destroy: () => void;
}

interface Card {
  accent: [number, number, number];
  picture: WebGLTexture;
  cover: [number, number];
  loaded: boolean;
  ready: number;
  label: WebGLTexture;
  sheen: number;
}

// Throws when WebGL2 is missing or a shader does not compile.
export function createScene(o: SceneOptions): Scene {
  const { canvas, projects } = o;
  const count = projects.length;
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error("WebGL2 is not available");

  const back = compile(gl, VERT, BACK_FRAG, "backdrop");
  const star = compile(gl, STAR_VERT, STAR_FRAG, "stars");
  const card = compile(gl, CARD_VERT, CARD_FRAG, "card");
  const text = compile(gl, CARD_VERT, TEXT_FRAG, "text");
  const hole = compile(gl, VERT, HOLE_FRAG, "hole");
  const portal = compile(gl, VERT, PORTAL_FRAG, "portal");

  // ---- geometry ----
  const array = (data: Float32Array, loc: number, size: number, divisor = 0) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(loc, divisor);
  };
  const screenVao = gl.createVertexArray();
  gl.bindVertexArray(screenVao);
  array(new Float32Array([-1, -1, 3, -1, -1, 3]), 0, 2);

  // A fine grid, so gravity can bend a sheet and not just move its corners.
  const GX = 28, GY = 20;
  const grid: number[] = [];
  for (let j = 0; j < GY; j++)
    for (let i = 0; i < GX; i++)
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) grid.push((i + a) / GX, (j + b) / GY);
  const gridVao = gl.createVertexArray();
  gl.bindVertexArray(gridVao);
  array(new Float32Array(grid), 0, 2);

  const starVao = gl.createVertexArray();
  gl.bindVertexArray(starVao);
  array(new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), 0, 2);
  const seeds = new Float32Array(STARS * 4);
  for (let i = 0; i < STARS; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.12 + Math.random() * 1.1;
    seeds.set([Math.cos(a) * r, Math.sin(a) * r, Math.random(), Math.pow(Math.random(), 2.2)], i * 4);
  }
  array(seeds, gl.getAttribLocation(star.prog, "aStar"), 4, 1);

  gl.enable(gl.BLEND);

  // ---- textures ----
  const texture = (mips: boolean) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const fill = (t: WebGLTexture, src: TexImageSource, premultiply: boolean) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  const cards: Card[] = projects.map((_, i) => ({
    accent: rgb(accentAt(i)),
    picture: texture(true),
    cover: [1, 1],
    loaded: false,
    ready: 0,
    label: texture(true),
    sheen: -1,
  }));
  const titleTex = texture(true);

  // ---- size ----
  let w = 0, h = 0, dpr = 1, quality = 1;
  let at = layOut(1, 1);
  let lettered = "";
  let fonts: Fonts | null = null;
  const letter = () => {
    const key = `${w}x${h}`;
    if (!fonts || lettered === key) return;
    lettered = key;
    const sharp = Math.min(window.devicePixelRatio || 1, 3);
    fill(titleTex, drawTitle(o.title, at.title.w, at.title.h, sharp, fonts), true);
    projects.forEach((p, i) =>
      fill(cards[i].label, drawLabel(p, at.text.w, at.text.h, sharp, fonts!, at.beside), true)
    );
  };
  const resize = () => {
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR) * quality;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    // The canvas runs under the browser's own bars; the layout keeps clear.
    at = layOut(w, Math.min(h, window.innerHeight));
    letter();
  };
  resize();

  // ---- loading: none of it blocks the opening ----
  let dead = false;
  const css = getComputedStyle(document.documentElement);
  const family = (name: string) => css.getPropertyValue(name).trim() || "sans-serif";
  const wanted: Fonts = { display: family("--font-sora"), sans: family("--font-geist-sans") };
  Promise.race([
    Promise.all([
      document.fonts.load(`800 36px ${wanted.display}`),
      document.fonts.load(`400 16px ${wanted.sans}`),
    ]).catch(() => null),
    new Promise((r) => setTimeout(r, 700)),
  ]).then(() => {
    if (dead) return;
    fonts = wanted;
    letter();
  });

  let pending = count;
  const arrived: { i: number; pic: ImageBitmap | HTMLImageElement }[] = [];
  projects.forEach((p, i) => {
    loadPicture(p.image, Math.ceil(at.card.w * dpr))
      .then((pic) => arrived.push({ i, pic }))
      .catch(() => {
        pending--; // the card keeps its plain face
      });
  });
  // One upload a frame, so a full list does not cost a long frame.
  const takePicture = () => {
    const next = arrived.shift();
    if (!next) return;
    const { i, pic } = next;
    try {
      fill(cards[i].picture, pic, false);
      const a = pic.width / pic.height, b = 1.6;
      cards[i].cover = a > b ? [b / a, 1] : [1, a / b];
      cards[i].loaded = true;
    } catch {
      // a picture the browser will not hand to the GPU: plain face again
    }
    if ("close" in pic) pic.close();
    pending--;
  };

  const mapTex = texture(false);
  let mapReady = false;
  const setMap = (m: { w: number; h: number; data: Float32Array }) => {
    gl.bindTexture(gl.TEXTURE_2D, mapTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, m.w, m.h, 0, gl.RGBA, gl.FLOAT, m.data);
    mapReady = true;
  };
  let worker: Worker | null = null;
  const quick = mapSize(at.hole.r, 0.6);
  try {
    worker = new Worker(new URL("../../space/trace.worker.ts", import.meta.url));
    worker.onmessage = (e) => !dead && setMap(e.data);
    worker.postMessage({ id: 1, ...quick });
    worker.postMessage({ id: 2, ...mapSize(at.hole.r, window.devicePixelRatio || 1) });
  } catch {
    setTimeout(() => !dead && setMap({ ...quick, data: traceDisk(quick.w, quick.h) }), 0);
  }

  // ---- state ----
  const turn = Math.min(TURN_MAX_S, SHOW_S / count);
  const stiffness = Math.max(8.5, 6 / turn); // how fast the orbit moves on
  let time = 0; // seconds drawn, so a slow frame stretches the film
  let launched = -1;
  let leaving = -1;
  let hurry = 1;
  let swallowed = false, opened = false, done = false;
  let pos = -0.9, speed = 0, target = 0; // which project is in front
  let turnsLeft = count, nextTurn = 0;
  let held = false, dragSpeed = 0;
  let travel = 0;
  const accent: [number, number, number] = [...cards[0].accent];

  const leave = () => {
    if (leaving >= 0) return;
    leaving = time;
    held = false;
  };

  const sheetUniforms = (p: ReturnType<typeof compile>) => {
    gl.useProgram(p.prog);
    gl.uniform2f(p.u("uView"), w, h);
    gl.uniform3f(p.u("uBH"), bh.x, bh.y, bh.r);
    gl.uniform1i(p.u("uTex"), 0);
  };
  const bh = { x: 0, y: 0, r: 0 };

  const draw = (dt: number) => {
    time += dt;
    takePicture();
    const { hole: home, front } = at;

    // ---- the clock ----
    if (launched < 0 && time > OPEN_S && (pending <= 0 || time > OPEN_S + WAIT_S)) {
      launched = time;
      nextTurn = time + LAUNCH_S * 0.6 + turn;
    }
    const out = launched < 0 ? -1 : time - launched;
    if (leaving < 0 && out >= 0 && !held && time > nextTurn) {
      if (--turnsLeft <= 0) leave();
      else {
        target++;
        nextTurn = time + turn;
      }
    }
    const gone = leaving < 0 ? 0 : (time - leaving) * hurry;
    const q = clamp01(gone / SWALLOW_S);
    const dive = clamp01((gone - SWALLOW_S * 0.72) / DIVE_S);
    if (leaving >= 0 && !swallowed) {
      swallowed = true;
      o.onSwallow();
    }
    if (dive > 0.02 && !opened) {
      opened = true;
      o.onPortal();
    }

    // ---- motion ----
    if (out >= 0 && !held) {
      // a critically damped spring: quick away, soft landing, and a swipe
      // can take over at any moment
      speed += (stiffness * stiffness * (target - pos) - 2 * stiffness * speed) * dt;
      pos += speed * dt;
    } else dragSpeed *= Math.exp(-dt * 10);
    const born = smooth(0, 0.9, time);
    const grow = dive * dive * (1.7 - 0.7 * dive);
    const far = Math.hypot(Math.max(home.x, w - home.x), Math.max(home.y, h - home.y)) * 1.12;
    const flare = out < 0 ? 0 : Math.exp(-out * 3.2) * smooth(0, 0.12, out);
    bh.x = home.x;
    bh.y = home.y;
    bh.r = home.r * (0.05 + 0.95 * (1 - Math.pow(1 - born, 3))) * (1 + 0.1 * flare + 0.12 * q);
    bh.r *= Math.pow(far / bh.r, grow);
    const warp = 0.02 + 0.28 * flare + 0.5 * q * q + 0.5 * dive;
    travel = (travel + (0.05 + warp * 0.9) * dt) % 1;

    // ---- picture ----
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);

    const lead = cards[((Math.round(pos) % count) + count) % count];
    const ease = 1 - Math.exp(-dt * 6);
    for (let k = 0; k < 3; k++) accent[k] = lerp(accent[k], lead.accent[k], ease);

    gl.bindVertexArray(screenVao);
    gl.useProgram(back.prog);
    gl.uniform2f(back.u("uView"), w, h);
    gl.uniform1f(back.u("uDpr"), dpr);
    gl.uniform3f(back.u("uBH"), bh.x, bh.y, bh.r);
    gl.uniform2f(back.u("uFront"), front.x, front.y);
    gl.uniform3f(back.u("uAccent"), ...accent);
    gl.uniform1f(back.u("uGlow"), out < 0 ? 0 : smooth(0, 0.8, out) * (1 - q));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(starVao);
    gl.useProgram(star.prog);
    gl.uniform2f(star.u("uView"), w, h);
    gl.uniform3f(star.u("uBH"), bh.x, bh.y, bh.r);
    gl.uniform1f(star.u("uDpr"), dpr);
    gl.uniform1f(star.u("uTravel"), travel);
    gl.uniform1f(star.u("uStreak"), 0.004 + 0.34 * warp * warp + 0.04 * warp);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, STARS);

    // The orbit. Depth grows from `focal` in front to focal + 2 * deep behind.
    const focal = Math.max(w, 420) * 1.35;
    const deep = focal * 0.9;
    const backScale = focal / (focal + 2 * deep);
    const across = w * 0.95; // wide enough to keep the neighbours off the words
    const ringY = (front.y - home.y) / (1 - backScale);
    const ringX = (front.x - home.x) / (1 - backScale);
    const camX = home.x - ringX * backScale;
    const camY = home.y - ringY * backScale;
    const step = (Math.PI * 2) / Math.min(count, SLOTS);
    const spin = held ? dragSpeed : speed;

    const placed = cards.map((c, i) => {
      let off = (((i - pos) % count) + count) % count;
      if (off > count / 2) off -= count;
      const angle = off * step;
      const z = Math.cos(angle);
      return { c, off, angle, z, i };
    });
    placed.sort((a, b) => a.z - b.z);

    const drawCard = ({ c, off, angle, z }: (typeof placed)[number]) => {
      if (out < 0) return;
      // The front card leads out of the hole and the rest follow it.
      const wait = Math.min(Math.abs(off), SLOTS / 2) * 0.09;
      const launch = 1 - Math.pow(clamp01((out - wait) / LAUNCH_S), 0.62);
      const inside = Math.max(launch, q);
      if (inside >= 1) return;
      const inRing = 1 - smooth(SLOTS / 2 - 0.6, SLOTS / 2 - 0.1, count > SLOTS ? Math.abs(off) : 0);
      if (inRing <= 0) return;
      if (c.loaded) c.ready = Math.min(1, c.ready + dt / 0.35);
      const near = Math.abs(off);
      if (near < 0.5) c.sheen = lerp(c.sheen < 0 ? -0.4 : c.sheen, 1.9, 1 - Math.exp(-dt * 2.6));
      else c.sheen = -1;

      const yaw = Math.sin(angle) * 0.95 + Math.max(-0.5, Math.min(0.5, spin * 0.05));
      const depth = focal + deep * (1 - z);
      sheetUniforms(card);
      gl.bindVertexArray(gridVao);
      gl.uniform2f(card.u("uSize"), at.card.w, at.card.h);
      gl.uniform1f(card.u("uPad"), CARD_PAD);
      gl.uniform2f(card.u("uShift"), 0, 0);
      gl.uniform1f(card.u("uScale"), 1);
      gl.uniform3f(card.u("uAt"), Math.sin(angle) * across + ringX, ringY, depth);
      gl.uniform1f(card.u("uYaw"), yaw);
      gl.uniform1f(card.u("uFall"), inside);
      gl.uniform3f(card.u("uCam"), camX, camY, focal);
      gl.uniform1f(card.u("uLensAmt"), smooth(0.1, -0.7, z));
      gl.uniform2f(card.u("uCover"), ...c.cover);
      gl.uniform1f(card.u("uReady"), smooth(0, 1, c.ready));
      gl.uniform3f(card.u("uAccent"), ...c.accent);
      gl.uniform1f(card.u("uFront"), smooth(-0.9, 0.9, z));
      // Straight behind the hole a card is only a smear of light; keep it
      // faint, so the disk stays clear.
      gl.uniform1f(card.u("uAlpha"), inRing * (0.22 + 0.78 * smooth(-1, -0.62, z)));
      gl.uniform1f(card.u("uSheen"), c.sheen < 0 ? -9 : c.sheen);
      gl.bindTexture(gl.TEXTURE_2D, c.picture);
      gl.drawArrays(gl.TRIANGLES, 0, grid.length / 2);

      const said = 1 - smooth(0.1, 0.42, near);
      if (said > 0 && fonts) {
        sheetUniforms(text);
        gl.uniform2f(text.u("uSize"), at.text.w, at.text.h);
        gl.uniform1f(text.u("uPad"), 0);
        gl.uniform2f(text.u("uShift"), at.text.dx, at.text.dy);
        gl.uniform1f(text.u("uScale"), 1);
        gl.uniform3f(text.u("uAt"), Math.sin(angle) * across + ringX, ringY, depth);
        gl.uniform1f(text.u("uYaw"), yaw);
        gl.uniform1f(text.u("uFall"), inside);
        gl.uniform3f(text.u("uCam"), camX, camY, focal);
        gl.uniform1f(text.u("uLensAmt"), 0);
        gl.uniform1f(text.u("uAlpha"), said);
        gl.uniform1f(text.u("uReveal"), 1);
        gl.bindTexture(gl.TEXTURE_2D, c.label);
        gl.drawArrays(gl.TRIANGLES, 0, grid.length / 2);
      }
    };

    placed.filter((p) => p.z < 0).forEach(drawCard);

    gl.bindVertexArray(screenVao);
    gl.useProgram(hole.prog);
    gl.uniform2f(hole.u("uView"), w, h);
    gl.uniform1f(hole.u("uDpr"), dpr);
    gl.uniform1f(hole.u("uTime"), time * (1 + 1.5 * q) + 6);
    gl.uniform3f(hole.u("uBH"), bh.x, bh.y, bh.r);
    gl.uniform1f(hole.u("uMapReady"), mapReady ? 1 : 0);
    gl.uniform1i(hole.u("uMap"), 0);
    gl.uniform1f(hole.u("uAlpha"), smooth(0, 0.35, time));
    gl.bindTexture(gl.TEXTURE_2D, mapTex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    placed.filter((p) => p.z >= 0).forEach(drawCard);

    // The title, until the launch pulls it in.
    const titleIn = out < 0 ? 0 : clamp01(out / 0.6);
    if (fonts && Math.max(titleIn, q) < 1) {
      sheetUniforms(text);
      gl.bindVertexArray(gridVao);
      gl.uniform2f(text.u("uSize"), at.title.w, at.title.h);
      gl.uniform1f(text.u("uPad"), 0);
      gl.uniform2f(text.u("uShift"), 0, 0);
      gl.uniform1f(text.u("uScale"), 0.94 + 0.06 * smooth(0.2, 1.6, time));
      gl.uniform3f(text.u("uAt"), at.title.x, at.title.y, 1);
      gl.uniform1f(text.u("uYaw"), 0);
      gl.uniform1f(text.u("uFall"), Math.max(titleIn, q));
      gl.uniform3f(text.u("uCam"), 0, 0, 1);
      gl.uniform1f(text.u("uLensAmt"), 0);
      gl.uniform1f(text.u("uAlpha"), 1);
      gl.uniform1f(text.u("uReveal"), smooth(0.25, 1.15, time));
      gl.bindTexture(gl.TEXTURE_2D, titleTex);
      gl.drawArrays(gl.TRIANGLES, 0, grid.length / 2);
    }

    if (dive > 0) {
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(screenVao);
      gl.useProgram(portal.prog);
      gl.uniform2f(portal.u("uView"), w, h);
      gl.uniform1f(portal.u("uDpr"), dpr);
      gl.uniform3f(portal.u("uBH"), bh.x, bh.y, bh.r);
      gl.uniform1f(portal.u("uOpen"), smooth(0, 0.45, dive));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (dive >= 1 && !done) {
      done = true;
      o.onDone();
    }
  };

  // ---- frame loop, with the same kind of governor as the page's sky ----
  let raf = 0, last = performance.now(), slow = 0, frames = 0;
  const loop = (now: number) => {
    const dt = now - last;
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
    draw(Math.min(dt, 50) / 1000);
    if (!done) raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const onLost = (e: Event) => {
    e.preventDefault();
    if (dead || done) return;
    done = true;
    cancelAnimationFrame(raf);
    if (!swallowed) o.onSwallow();
    if (!opened) o.onPortal();
    o.onDone();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  window.addEventListener("resize", resize);

  return {
    leave: () => {
      if (leaving < 0) hurry = 1.35; // asked for, so be quick about it
      leave();
    },
    grab: () => {
      if (leaving >= 0 || launched < 0) return;
      held = true;
      dragSpeed = 0;
    },
    drag: (dx) => {
      if (!held) return;
      const by = -dx / (w * 0.6);
      pos += by;
      dragSpeed = lerp(dragSpeed, by * 60, 0.35);
    },
    release: () => {
      if (!held) return;
      held = false;
      speed = dragSpeed;
      target = Math.round(pos + dragSpeed * 0.18);
      // the visitor is choosing now: give them time to read
      nextTurn = time + Math.max(turn, 1.8);
    },
    destroy: () => {
      dead = true;
      done = true;
      cancelAnimationFrame(raf);
      worker?.terminate();
      canvas.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("resize", resize);
      // The canvas is thrown away with the intro, so its memory can go now.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
