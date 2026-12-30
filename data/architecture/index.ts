import type { Architecture } from "./types";

// Project id -> its diagram. Loaded when someone opens it, so the page itself
// carries none of this. A project without an entry simply has no button.
export const ARCHITECTURES: Record<string, () => Promise<Architecture>> = {
  holdfast: () => import("./holdfast").then((m) => m.default),
  "truckroll-ai": () => import("./truckroll-ai").then((m) => m.default),
  "showroom-ai": () => import("./showroom-ai").then((m) => m.default),
  "painter-quote": () => import("./painter-quote").then((m) => m.default),
  "passport-cropper": () => import("./passport-cropper").then((m) => m.default),
  "team-github-dashboard": () => import("./team-github-dashboard").then((m) => m.default),
};
