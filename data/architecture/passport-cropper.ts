import type { Architecture } from "./types";

const passport: Architecture = {
  summary:
    "There is no server to protect. Everything that touches a photo runs in your own browser, and all that's downloaded is the app and a face model from Google.",
  zones: [
    { name: "Outside", along: [0, 0], across: [1, 2], outside: true },
    { name: "Your browser", along: [1, 3], across: [0, 2] },
  ],
  parts: [
    { id: "pages", name: "GitHub Pages", note: "App files", along: 0, across: 1 },
    { id: "google", name: "Google", note: "Face model", along: 0, across: 2 },
    { id: "photo", name: "Your scan", note: "Never leaves", along: 1, across: 0, guard: "lock" },
    { id: "app", name: "App", note: "React", along: 1, across: 1 },
    { id: "edges", name: "Edge finder", note: "OpenCV", along: 2, across: 0 },
    { id: "review", name: "Your check", note: "Move, rotate", along: 2, across: 1, guard: "person" },
    { id: "faces", name: "Face finder", note: "MediaPipe", along: 2, across: 2 },
    { id: "out", name: "Print files", note: "JPEG or ZIP", along: 3, across: 1 },
  ],
  links: [
    { id: "pages-app", from: "pages", to: "app", gate: "lock" },
    { id: "google-faces", from: "google", to: "faces", gate: "lock" },
    { id: "photo-app", from: "photo", to: "app" },
    { id: "app-edges", from: "app", to: "edges" },
    { id: "app-faces", from: "app", to: "faces" },
    { id: "app-review", from: "app", to: "review" },
    { id: "review-out", from: "review", to: "out" },
  ],
  routes: [
    {
      id: "crop",
      name: "Crop a scan",
      steps: [
        { link: "photo-app", carry: "Scan with six photos", say: "You choose a scan. The browser opens it straight from your device." },
        { link: "app-edges", carry: "Find each photo", say: "OpenCV looks for the photos' edges on a separate thread, so the page stays quick." },
        { link: "app-edges", back: true, carry: "Six tilted boxes", say: "It finds each photo and how far it's tilted." },
        { link: "app-faces", carry: "Which way is up?", say: "The face finder tells which way up each photo is. It looks for a face and doesn't know whose it is." },
        { link: "app-faces", back: true, carry: "Two upside down", say: "Photos that were scanned the wrong way round are turned." },
        { link: "app-review", carry: "Does this look right?", say: "Nothing is final until you've seen it. You can move, resize or turn every box." },
        { link: "review-out", carry: "35 × 45 mm, 600 dpi", say: "The finished photos are made in the browser and saved to your device." },
      ],
    },
    {
      id: "download",
      name: "What gets downloaded",
      steps: [
        { link: "pages-app", carry: "App files", say: "Opening the page downloads the app from GitHub Pages, like any website." },
        { link: "google-faces", carry: "Face model, 230 KB", say: "The first time faces are needed, a small model comes from Google. Google sees a download, not a photo." },
        { link: "photo-app", carry: "Your scan", say: "Your scan only ever moves inside the browser. The app has no code that uploads it." },
      ],
    },
  ],
  protections: [
    { id: "upload", kind: "lock", name: "Photos never leave", at: ["photo", "photo-app"], detail: "There's no upload, no account and no database. With no copy on a server, there's nothing there to leak." },
    { id: "down", kind: "lock", name: "Downloads only", at: ["pages-app", "google-faces"], detail: "Two places send files in: GitHub Pages and, for the face model, Google. Nothing about your photo is part of either request." },
    { id: "trace", kind: "mask", name: "Nothing kept", at: ["app"], detail: "The only thing the app remembers is that you've seen the guide. Close the tab and the photos are gone from it." },
    { id: "review", kind: "person", name: "You have the last word", at: ["review"], detail: "Every box the app finds can be moved, resized or turned before anything is saved." },
    { id: "open", kind: "code", name: "Easy to check", at: ["app", "edges", "faces"], detail: "The code is public, and your browser's network panel shows every request the page makes." },
  ],
  limits:
    "The browser isn't told to block other connections, so the promise rests on the code. Hosting the face model with the app would remove the one download from Google.",
};

export default passport;
