import type { Architecture } from "./types";

const showroom: Architecture = {
  summary:
    "The web pages, the assistant and outside AI clients all pass one rule that decides whose leads they can see. The AI model runs on the same machine.",
  zones: [
    { name: "Outside", along: [0, 0], across: [0, 2], outside: true },
    { name: "App", along: [1, 2], across: [0, 2] },
    { name: "Data", along: [3, 4], across: [0, 1] },
    { name: "AI", along: [3, 4], across: [2, 2] },
  ],
  parts: [
    { id: "staff", name: "Staff app", note: "Vue, Inertia", along: 0, across: 0 },
    { id: "client", name: "AI client", note: "Claude Desktop", along: 0, across: 2 },
    { id: "web", name: "Web app", note: "Laravel", along: 1, across: 0 },
    { id: "mcp", name: "MCP server", note: "Six tools", along: 1, across: 2 },
    { id: "scope", name: "Access rule", note: "Who sees what", along: 2, across: 1, guard: "rule" },
    { id: "mask", name: "Masking", note: "On the way out", along: 2, across: 2, guard: "mask" },
    { id: "pg", name: "PostgreSQL", note: "Hybrid search", along: 3, across: 0 },
    { id: "files", name: "File store", note: "Documents", along: 3, across: 1 },
    { id: "worker", name: "Workers", note: "Redis queue", along: 4, across: 1 },
    { id: "model", name: "Ollama", note: "Runs locally", along: 3, across: 2 },
  ],
  links: [
    { id: "staff-web", from: "staff", to: "web", gate: "key" },
    { id: "client-mcp", from: "client", to: "mcp", gate: "key" },
    { id: "web-scope", from: "web", to: "scope" },
    { id: "mcp-scope", from: "mcp", to: "scope" },
    { id: "scope-mask", from: "scope", to: "mask" },
    { id: "mask-mcp", from: "mask", to: "mcp" },
    { id: "scope-pg", from: "scope", to: "pg" },
    { id: "scope-files", from: "scope", to: "files" },
    { id: "scope-model", from: "scope", to: "model" },
    { id: "files-worker", from: "files", to: "worker" },
    { id: "worker-model", from: "worker", to: "model" },
    { id: "worker-pg", from: "worker", to: "pg" },
  ],
  routes: [
    {
      id: "ask",
      name: "Ask the assistant",
      steps: [
        { link: "staff-web", carry: "Overnight test drive?", say: "A salesperson asks if a customer can take a car home overnight. They have to be signed in." },
        { link: "web-scope", carry: "Salesperson", say: "The access rule looks up who is asking: a salesperson sees their own leads, a manager sees everyone's." },
        { link: "scope-pg", carry: "Search what they can see", say: "Three searches run at once, by meaning, by words and by stock number. Each one carries that limit." },
        { link: "scope-pg", back: true, carry: "Five best passages", say: "The best passages come back. Phone numbers, emails and card numbers were masked before they were indexed." },
        { link: "scope-model", carry: "Question + sources", say: "The model gets the question and those numbered passages. It runs on the same machine, so nothing is sent to an AI company." },
        { link: "scope-model", back: true, carry: "Answer [1] [2]", say: "The answer comes back word by word, with its sources numbered." },
        { link: "web-scope", back: true, carry: "Answer [1] [2]", say: "It streams back through the web app." },
        { link: "staff-web", back: true, carry: "Answer + sources", say: "The salesperson reads the answer and can check every source." },
      ],
    },
    {
      id: "client",
      name: "Ask from Claude",
      steps: [
        { link: "client-mcp", carry: "What did we last discuss?", say: "Claude asks about a customer's history. Its token opens the AI tools and nothing else." },
        { link: "mcp-scope", carry: "Token's owner", say: "The token acts as the person who made it, under the same access rule as the web pages." },
        { link: "scope-pg", carry: "Their own lead", say: "Only a lead that person could open themselves is read." },
        { link: "scope-pg", back: true, carry: "Notes and calls", say: "The history comes back with everything the staff wrote down." },
        { link: "scope-mask", carry: "519-555-0143", becomes: "[phone]", say: "The client may use a cloud model, so contact and card details in the notes are replaced on the way out." },
        { link: "mask-mcp", carry: "Masked history", say: "What's left is the history, plus a link to the lead for the real details." },
        { link: "client-mcp", back: true, carry: "Masked history", say: "Claude can summarize it without ever seeing the phone number." },
      ],
    },
    {
      id: "refused",
      name: "Open a colleague's lead",
      steps: [
        { link: "client-mcp", carry: "Show lead 88", say: "An AI client asks for a lead that belongs to another salesperson." },
        { link: "mcp-scope", carry: "Lead 88", becomes: "No lead #88 you can see", refused: true, say: "Refused. The reply is the same as for a lead that doesn't exist, so nobody can find out which numbers are real." },
      ],
    },
    {
      id: "document",
      name: "Add a policy",
      steps: [
        { link: "staff-web", carry: "Warranty policy.pdf", say: "Someone uploads a policy for the assistant to use." },
        { link: "web-scope", carry: "Is this a manager?", say: "Everyone can read policies. Only a manager can add, change or remove one." },
        { link: "scope-files", carry: "The original file", say: "The file is stored, and the slow work goes on a queue so nobody has to wait." },
        { link: "files-worker", carry: "Split into passages", say: "A worker pulls out the text, splits it at its headings and masks contact details." },
        { link: "worker-model", carry: "Masked passages", say: "The local model turns each masked passage into numbers that can be searched by meaning." },
        { link: "worker-model", back: true, carry: "Embeddings", say: "The numbers come back." },
        { link: "worker-pg", carry: "Ready to search", say: "Passages and numbers are saved together. The next question can use the new policy." },
      ],
    },
  ],
  protections: [
    { id: "signin", kind: "key", name: "Staff sign-in", at: ["staff-web"], detail: "Five attempts a minute for each account and address. People can also turn on a second step for signing in." },
    { id: "token", kind: "key", name: "Narrow AI tokens", at: ["client-mcp", "mcp"], detail: "A token opens the AI tools and nothing else. It's shown once, stored as a hash, limited to 60 calls a minute and revoked in one click." },
    { id: "scope", kind: "rule", name: "One access rule", at: ["scope"], detail: "Pages, search and AI tools share the same limited queries and policies, so the assistant can't show a lead someone couldn't open." },
    { id: "mask", kind: "mask", name: "Contact details masked", at: ["mask", "worker"], detail: "Phone numbers, emails and card numbers are masked before text is indexed, before notes are used to draft a follow-up, and before anything goes to an AI client." },
    { id: "local", kind: "lock", name: "The AI stays home", at: ["scope-model", "worker-model", "model"], detail: "Answers and search both use models on the same machine. No customer record is sent to an outside AI service unless someone connects an AI client." },
    { id: "write", kind: "code", name: "One tool can write", at: ["mcp"], detail: "AI clients can add a note to a lead they can see, and it's labelled as theirs in the history. Every other tool only reads." },
  ],
  limits:
    "Customer names aren't masked, and neither is what someone types into a question. It runs on one machine, with a made-up dealership.",
};

export default showroom;
