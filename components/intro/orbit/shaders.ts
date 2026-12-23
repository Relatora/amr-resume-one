import { COMMON, HOLE } from "@/components/space/shaders";

// GLSL for the phone intro (scene.ts). Everything is drawn into one canvas:
// Chrome on Android splits large moving page layers into tiles and can show
// a frame before all of them are drawn, which is what made the ad-style
// intro flicker there. A canvas is a single picture, so it cannot tear.
//
// Positions are CSS px with y down. Output is premultiplied.

// Where a point ends up while it is falling into the hole (q: 0 out, 1 gone).
// Points nearer the hole go first, so a card stretches as it falls, and the
// whole path winds round the hole.
const FALL = /* glsl */ `
uniform vec2 uView;   // viewport
uniform vec3 uBH;     // hole centre x, y and shadow radius
vec3 fall(vec2 s, float q) { // xy: position, z: opacity
  vec2 d = s - uBH.xy;
  float r = length(d);
  float near = clamp(r / (0.75 * max(uView.x, uView.y)), 0.0, 1.0);
  float k = clamp(q * 1.8 - near * 0.8, 0.0, 1.0);
  float a = k * k * 2.8, c = cos(a), n = sin(a);
  d = vec2(c * d.x - n * d.y, n * d.x + c * d.y) * (1.0 - pow(k, 1.4));
  float seen = q <= 0.0 ? 1.0 : smoothstep(uBH.z * 0.9, uBH.z * 1.7, length(d));
  return vec3(uBH.xy + d, seen);
}
// Light from behind the hole reaches us bent outward round it.
vec2 lens(vec2 s, float amount) {
  vec2 d = s - uBH.xy;
  float b = max(length(d), 0.001), e = uBH.z * 1.45;
  return uBH.xy + d / b * mix(b, 0.5 * (b + sqrt(b * b + 4.0 * e * e)), amount);
}
vec4 clip(vec2 s) { return vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, 0.0, 1.0); }
`;

// ---- backdrop: near-black space lit by the project in front ----------------
export const BACK_FRAG = /* glsl */ `${COMMON}
uniform vec2 uView;
uniform float uDpr;
uniform vec3 uBH;
uniform vec2 uFront;   // where the front card sits
uniform vec3 uAccent;  // its colour
uniform float uGlow;
out vec4 frag;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;
  float m = max(uView.x, uView.y);
  vec2 a = (p - uFront) / m, b = (p - uBH.xy) / m;
  vec3 col = vec3(0.016, 0.022, 0.048);
  col += uAccent * 0.20 * uGlow * exp(-dot(a, a) * 9.0);
  col += vec3(0.30, 0.16, 0.42) * 0.16 * exp(-dot(b, b) * 7.0);
  col += (hash12(gl_FragCoord.xy) - 0.5) / 160.0; // dither, or the glow bands
  frag = vec4(max(col, 0.0), 1.0);
}
`;

// ---- stars: instanced streaks flying outward from the hole -----------------
export const STAR_VERT = /* glsl */ `#version 300 es
precision highp float;
${FALL}
in vec2 aPos;    // quad corner, 0..1
in vec4 aStar;   // direction x, y, depth phase, brightness
uniform float uTravel, uStreak, uDpr;
out vec2 vUv;
out vec4 vCol;
vec2 at(float z) { return lens(uBH.xy + aStar.xy * max(uView.x, uView.y) * 0.32 / z, 1.0); }
void main() {
  float z = fract(aStar.z - uTravel) + 0.05;       // 1.05 far .. 0.05 near
  vec2 a = at(z), b = at(z + uStreak * (0.3 + z)); // head, tail
  vec2 along = a - b;
  float len = length(along);
  along = len > 0.01 ? along / len : vec2(1.0, 0.0);
  float w = max((0.55 + 1.5 * aStar.w) * (1.25 - z), 1.0 / uDpr);
  vec2 side = vec2(-along.y, along.x) * w;
  vec2 s = mix(b - along * w, a + along * w, aPos.x) + side * (aPos.y * 2.0 - 1.0);
  vUv = aPos * 2.0 - 1.0;
  float fade = smoothstep(1.05, 0.75, z) * smoothstep(0.05, 0.12, z);
  // a long streak spreads the same light over more pixels
  float spread = 1.0 / (1.0 + len / 220.0);
  vec3 tint = mix(vec3(1.0, 0.80, 0.62), vec3(0.72, 0.84, 1.0), fract(aStar.w * 7.3));
  vCol = vec4(tint, fade * (0.38 + 1.1 * aStar.w) * spread);
  gl_Position = clip(s);
}
`;
export const STAR_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vCol;
out vec4 frag;
void main() {
  float v = (1.0 - vUv.y * vUv.y) * (1.0 - pow(abs(vUv.x), 6.0));
  frag = vec4(vCol.rgb * vCol.a * v, 0.0); // light only: adds, never covers
}
`;

// ---- cards and lettering ----------------------------------------------------
export const CARD_VERT = /* glsl */ `#version 300 es
precision highp float;
${FALL}
in vec2 aPos;           // grid vertex, 0..1
uniform vec2 uSize;     // the sheet's size
uniform float uPad;     // room around it for the glow
uniform vec2 uShift;    // offset from the card's centre
uniform vec3 uAt;       // card centre: x, y on the ring and depth
uniform float uYaw, uFall, uScale;
uniform vec3 uCam;      // vanishing point x, y and focal length
uniform float uLensAmt;
out vec2 vLocal;        // px from the sheet's centre
out float vSeen;
void main() {
  vec2 l = (aPos - 0.5) * (uSize + 2.0 * uPad);
  vLocal = l;
  l = (l + uShift) * uScale;
  float depth = uAt.z + l.x * sin(uYaw);
  vec2 s = uCam.xy + vec2(uAt.x + l.x * cos(uYaw), uAt.y + l.y) * uCam.z / max(depth, 1.0);
  vec3 f = fall(lens(s, uLensAmt), uFall);
  vSeen = f.z;
  gl_Position = clip(f.xy);
}
`;
export const CARD_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vLocal;
in float vSeen;
uniform vec2 uSize;
uniform sampler2D uTex;
uniform vec2 uCover;    // fraction of the picture shown in x and y
uniform float uReady;   // picture faded in, 0..1
uniform vec3 uAccent;
uniform float uFront;   // 1 in front, 0 on the far side
uniform float uAlpha, uSheen;
out vec4 frag;
void main() {
  float rad = 14.0;
  vec2 q = abs(vLocal) - uSize * 0.5 + rad;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
  float aa = max(fwidth(sd), 0.001);
  float body = clamp(0.5 - sd / aa, 0.0, 1.0);

  vec2 uv = vLocal / uSize + 0.5;
  // Shown until the picture arrives, and for good if it never does.
  vec3 blank = mix(vec3(0.05, 0.075, 0.15), uAccent, 0.10 + 0.35 * smoothstep(0.2, 1.4, uv.x + uv.y * 0.6));
  vec2 t = vec2(0.5 + (uv.x - 0.5) * uCover.x, uv.y * uCover.y); // keep the top, like object-top
  vec3 col = mix(blank, texture(uTex, t).rgb, uReady);

  // The far side falls into shade, warmed by the disk.
  col *= mix(vec3(0.42, 0.34, 0.32), vec3(1.0), uFront);
  // A band of light crosses each card as it comes to the front.
  float band = uv.x + uv.y * 0.35 - uSheen;
  col += vec3(1.0) * 0.38 * exp(-band * band * 90.0) * uFront;
  // A lit edge in the project's colour.
  float edge = exp(-abs(sd + 1.0) / 1.1);
  col += uAccent * edge * (0.35 + 0.65 * uFront);

  float glow = exp(-max(sd, 0.0) / 13.0) * smoothstep(34.0, 6.0, sd) * (1.0 - body) * 0.42 * uFront;
  frag = (vec4(col, 1.0) * body + vec4(uAccent * glow, 0.0)) * uAlpha * vSeen;
}
`;
// Lettering, drawn once to a texture. uReveal writes it on from the left
// behind a hot edge, in the colours of the disk.
export const TEXT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vLocal;
in float vSeen;
uniform vec2 uSize;
uniform sampler2D uTex;
uniform float uAlpha, uReveal;
out vec4 frag;
void main() {
  vec2 uv = vLocal / uSize + 0.5;
  vec4 c = texture(uTex, uv);
  float x = uReveal * 1.35 - uv.x;
  float on = smoothstep(0.0, 0.10, x);
  float hot = on * (1.0 - smoothstep(0.05, 0.34, x));
  vec3 rgb = mix(c.rgb, vec3(1.0, 0.70, 0.34) * c.a, hot);
  frag = vec4(rgb, c.a) * on * uAlpha * vSeen;
}
`;

// ---- the hole, and the way out through it -----------------------------------
export const HOLE_FRAG = /* glsl */ `${COMMON}
${HOLE}
uniform vec2 uView;
uniform float uDpr, uTime, uAlpha;
uniform vec3 uBH;
out vec4 frag;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  shadeHole(p - uBH.xy, uBH.z, uDpr, uTime, col, alpha);
  frag = vec4(col, alpha) * uAlpha;
}
`;
// Cuts the shadow out of the finished picture, so the page shows through it.
export const PORTAL_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uView;
uniform float uDpr, uOpen;
uniform vec3 uBH;
out vec4 frag;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;
  float r = length(p - uBH.xy);
  frag = vec4(0.0, 0.0, 0.0, uOpen * clamp(0.5 + (uBH.z * 0.985 - r) * uDpr * 0.5, 0.0, 1.0));
}
`;
