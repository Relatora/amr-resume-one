import type { Architecture } from "./types";

const painter: Architecture = {
  summary:
    "One small program on Cloudflare serves painters and their customers through separate doors. The AI can point out work, but it can't set a price.",
  zones: [
    { name: "Outside", along: [0, 0], across: [0, 1], outside: true },
    { name: "Worker", along: [1, 2], across: [0, 2] },
    { name: "Storage", along: [3, 3], across: [0, 1] },
    { name: "AI", along: [3, 3], across: [2, 2] },
  ],
  parts: [
    { id: "customer", name: "Customer", note: "No account", along: 0, across: 0 },
    { id: "painter", name: "Painter", note: "Phone or PC", along: 0, across: 1 },
    { id: "public", name: "Quote page", note: "Read only", along: 1, across: 0 },
    { id: "api", name: "API", note: "Hono", along: 1, across: 1 },
    { id: "ready", name: "Ready check", note: "Finished only", along: 2, across: 0, guard: "code" },
    { id: "owner", name: "Owner rule", note: "Own quotes", along: 2, across: 1, guard: "rule" },
    { id: "adapter", name: "AI check", note: "Both ways", along: 2, across: 2, guard: "code" },
    { id: "db", name: "D1", note: "Quotes, prices", along: 3, across: 0 },
    { id: "photos", name: "R2", note: "Photos", along: 3, across: 1 },
    { id: "model", name: "Vision model", note: "Gemma 4", along: 3, across: 2 },
  ],
  links: [
    { id: "customer-public", from: "customer", to: "public", gate: "key" },
    { id: "painter-api", from: "painter", to: "api", gate: "key" },
    { id: "public-ready", from: "public", to: "ready" },
    { id: "ready-db", from: "ready", to: "db" },
    { id: "api-owner", from: "api", to: "owner" },
    { id: "owner-db", from: "owner", to: "db" },
    { id: "owner-photos", from: "owner", to: "photos" },
    { id: "owner-adapter", from: "owner", to: "adapter" },
    { id: "adapter-model", from: "adapter", to: "model" },
  ],
  routes: [
    {
      id: "scope",
      name: "Check job photos",
      steps: [
        { link: "painter-api", carry: "What am I missing?", say: "A painter asks the AI to look over the photos of a job. Their sign-in is checked first." },
        { link: "api-owner", carry: "Is it their quote?", say: "The quote has to belong to the painter who is asking." },
        { link: "owner-photos", back: true, carry: "Job photos", say: "The photos come out of storage." },
        { link: "owner-db", back: true, carry: "Names, not prices", say: "So do the names in the painter's price book. The prices stay behind." },
        { link: "owner-adapter", carry: "Photos + names", say: "The request is put together in one place, whichever AI company is used." },
        { link: "adapter-model", carry: "No sizes, no prices", say: "The model is told to look for work the painter may have missed, and never to guess a size, an hour or a price." },
        { link: "adapter-model", back: true, carry: "Wallpaper, water stain", say: "It answers with a list, and says how sure it is about each item." },
        { link: "owner-adapter", back: true, carry: "Raw reply", becomes: "Checked list", say: "The reply is checked. If the model made up a price-book entry, that link is dropped." },
        { link: "api-owner", back: true, carry: "Suggestions", say: "What's left are suggestions, not a quote." },
        { link: "painter-api", back: true, carry: "Add these?", say: "The painter picks what to add, measures it and sets the price." },
      ],
    },
    {
      id: "customer",
      name: "Send a quote",
      steps: [
        { link: "customer-public", carry: "Private link", say: "The customer opens a link from the painter. They don't need an account." },
        { link: "public-ready", carry: "Which quote?", say: "The link holds a long random code, far too long to guess." },
        { link: "ready-db", back: true, carry: "The quote", say: "The quote is loaded and checked: every line needs a quantity and a price the painter has agreed to." },
        { link: "public-ready", back: true, carry: "Finished quote", say: "Internal numbers and codes are left out of what the customer gets." },
        { link: "customer-public", back: true, carry: "Quote to read", say: "The customer reads the quote. This door can't change anything." },
      ],
    },
    {
      id: "unfinished",
      name: "Open it too early",
      steps: [
        { link: "customer-public", carry: "Private link", say: "The customer opens the link while the painter is still changing the quote." },
        { link: "public-ready", carry: "Which quote?", say: "The code is right, so the quote is found." },
        { link: "ready-db", back: true, carry: "One price missing", becomes: "Quote is being updated", refused: true, say: "Held back. A half-finished price never reaches a customer as if it were an offer." },
      ],
    },
    {
      id: "refused",
      name: "Reach for another quote",
      steps: [
        { link: "painter-api", carry: "Open this quote", say: "A signed-in painter tries the address of somebody else's quote." },
        { link: "api-owner", carry: "Not their quote", becomes: "Not found", refused: true, say: "Refused. The answer is the same as for a quote that doesn't exist." },
      ],
    },
  ],
  protections: [
    { id: "signin", kind: "key", name: "Sign-in without passwords", at: ["painter-api"], detail: "A link by email that works once and expires in 15 minutes. Only its hash is stored, and the reply never says whether an address has an account." },
    { id: "link", kind: "key", name: "Links nobody can guess", at: ["customer-public"], detail: "Each quote has its own 128-bit random code. It opens that one quote, to read only." },
    { id: "owner", kind: "rule", name: "Painters see their own", at: ["owner"], detail: "Quotes, price books and settings are looked up by the signed-in painter as well as by number." },
    { id: "ai", kind: "code", name: "The AI can't set prices", at: ["adapter", "adapter-model"], detail: "It never gets the prices, is told not to guess sizes, and its reply is checked before anyone sees it. Totals are plain arithmetic." },
    { id: "ready", kind: "code", name: "No half-finished offers", at: ["ready"], detail: "A quote with a missing quantity or an unconfirmed price can't be opened by a customer, even through a link that worked before." },
    { id: "secret", kind: "lock", name: "Refuses to run unsafely", at: ["api"], detail: "Outside demo mode, sign-in won't start without its own secret key, so it can't fall back on the one in the public code." },
  ],
  limits:
    "It starts in demo mode, with one shared account and prepared AI answers. Photos open for anyone who has their random address, and sign-in emails aren't rate limited yet.",
};

export default painter;
