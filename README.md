# Amr Abdallah - Personal Resume Website

The interactive resume of **Amr Abdallah**, Senior Software Engineering Lead at AlumaPower - [live](https://amr-abdallah.ca/).

I'm a solutions architect and full-stack engineer with 10+ years of hands-on engineering: real-time IoT telemetry on Azure, company-wide web applications behind a single authentication gateway, and a Copilot Studio agent over enterprise quality and supply-chain data. I lead a team of engineers and teach front-end development at Lambton College.

This site is both my resume and a small showcase of how I like to build: content-driven, animated with intent, and editable in place.

## Highlights

- **Two worlds, one page** - dark mode is a WebGL2 sky: a black hole whose disk is ray-traced in a Web Worker and animated in a shader, gravitationally lensing coloured stars, the Milky Way and filamented nebula gas behind it, with the occasional shooting star; light mode is a paper-craft sky built in SVG: a cut-paper sun that sets into a layered paper ocean as you scroll, drifting three-sheet clouds, folded-paper birds, and live-weather paper rain. All scroll motion runs on sprung values over GPU layers so it glides.
- **Projects deck** - big cards that pin and stack as you scroll, tilting toward the cursor, fed from `content.json`.
- **Interactive skills board** - every skill on one board; pick an area and its skills glide to the front in that area's colour.
- **Sky keywords** - focus areas written faintly across the sky, behind the clouds in light mode and under the stars and black hole in dark mode, shown only from Projects to Contact.
- **Project intro spot** - on a visitor's first load each session, a short ad-style cut flashes each GitHub project (flash frames, glitch, wipe and iris cuts, slam-in type), then the cards fly into a replay button in the header. Skippable with Esc; reduced motion swaps the flashes for crossfades. Phones and tablets get their own WebGL version instead: the projects burst out of a black hole onto an orbit you can spin with a swipe, then everything falls back in and the page appears through the hole. Reduced motion gets a still sheet. Projects come from `content.json` and the in-page editor, with screenshots in `public/projects/`. Both intros lay themselves out from that list, so a new project needs no code.
- **Sharing and search** - link previews use `app/opengraph-image.jpg` (1200x630; redo it, and its `.alt.txt`, when the name or titles change). `lib/site.ts` holds the address and the short description, `app/sitemap.ts` and `app/robots.ts` serve crawlers, and `app/page.tsx` adds schema.org profile data built from `content.json`.
- **Holiday greetings** - on the day itself, a full-screen WebGL greeting plays once per visit after the intro, and the A in the hero name dresses up: Christmas (Dec 25), New Year (Jan 1, with the year worked out from the date), Canadian Thanksgiving (second Monday of October), and the first day of Ramadan, Eid al-Fitr and Eid al-Adha (Umm al-Qura calendar, so local sighting can differ by a day). Dates are rules in `lib/holidays.ts`, never a list of years, and go by the visitor's clock. Preview any of them with `?holiday=christmas`, `newyear`, `thanksgiving`, `ramadan`, `eid-fitr` or `eid-adha`.
- **Role-based resume downloads** - visitors pick the version that fits the role they're hiring for (Senior Software Engineer, Solutions Architect, Senior Full-Stack Engineer, Applied AI Engineer, Software Engineering Manager). Each option in `content.json` maps to a PDF in `docs/resumes/`, served by `app/resume/[role]/route.ts` through an allowlist; the old `/resume` link redirects to the default.
- **Content as data** - the entire resume lives in [`data/content.json`](data/content.json). No copy is hardcoded in components.
- **In-page editing** - an owner mode (password-gated) edits every section through inline forms: add, remove, reorder, and rewrite without touching JSON.
- **Demo mode** - visitors can try the editor safely; nothing persists, and a Reset button restores the original at any time.
- **Hybrid persistence** - running locally, edits write straight back to `content.json`; on the deployed site they layer into `localStorage` with a one-click JSON export for committing later.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS v4 |
| Animation | Framer Motion + a hand-rolled canvas starfield |
| Content | Single typed `content.json` |
| Hosting | Vercel (zero-config) |

## Running locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. In local dev, saves from the in-page editor write directly to `data/content.json` - commit and push to publish.

## Project layout

```
data/content.json        # all resume content
app/                     # layout, page, /api/content (dev-only file writes)
app/resume/[role]/       # streams the role-based resume PDFs
docs/resumes/            # the published PDFs (generated, see below)
components/sections/     # Hero, Experience, Skills, Education, Contact
components/editor/       # slide-in edit panel + form primitives
components/providers/    # auth, content (persistence), editor state
components/space/        # dark theme: the WebGL2 sky, disk ray tracer and shooting stars
components/Galaxy.tsx    # dark theme fallback: the 2D canvas galaxy, used without WebGL2
components/paper/        # light theme: the paper-craft sky, sea and sky keywords
components/holiday/      # the holiday greetings and what the name wears
components/intro/        # the project intro spot and its replay button
```

## Updating the resume PDFs

The PDFs are generated from the LaTeX master CVs kept in a separate, private job-search workspace. Its `tools/build_public_resumes.py` compiles each master without the phone number, checks it is exactly two pages, and copies it into `docs/resumes/`. Commit the new PDFs and push to publish.

---

Reach me at [relatora@gmail.com](mailto:relatora@gmail.com).

## License

Copyright (c) 2026 Amr Abdallah. All rights reserved.

The source is public to read, not to use. You may view it to evaluate my work, but you may not run, copy, modify, redistribute or train AI models on it. See [LICENSE](LICENSE) for the full terms.
