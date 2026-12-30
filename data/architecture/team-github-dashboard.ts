import type { Architecture } from "./types";

const dashboard: Architecture = {
  summary:
    "Every request has its role checked next to the data it wants. Only one part of the app talks to GitHub, and the key it uses is stored encrypted.",
  zones: [
    { name: "Outside", along: [0, 0], across: [0, 2], outside: true },
    { name: "App", along: [1, 2], across: [0, 2] },
    { name: "Data", along: [3, 3], across: [0, 1] },
    { name: "GitHub", along: [3, 3], across: [2, 2], outside: true },
  ],
  parts: [
    { id: "visitor", name: "Visitor", note: "No sign-in", along: 0, across: 0 },
    { id: "member", name: "Team member", note: "Signed in", along: 0, across: 1 },
    { id: "demo", name: "Demo page", note: "Reads only", along: 1, across: 0 },
    { id: "roles", name: "Role check", note: "Every request", along: 1, across: 1, guard: "rule" },
    { id: "sample", name: "Demo data", note: "All made up", along: 2, across: 0 },
    { id: "app", name: "Dashboard", note: "Next.js", along: 2, across: 1 },
    { id: "scanner", name: "Scanner", note: "One way out", along: 2, across: 2, guard: "code" },
    { id: "db", name: "Postgres", note: "Commit history", along: 3, across: 0 },
    { id: "vault", name: "GitHub key", note: "Encrypted", along: 3, across: 1, guard: "lock" },
    { id: "github", name: "GitHub API", note: "Your repos", along: 3, across: 2 },
  ],
  links: [
    { id: "visitor-demo", from: "visitor", to: "demo" },
    { id: "demo-sample", from: "demo", to: "sample" },
    { id: "member-roles", from: "member", to: "roles", gate: "key" },
    { id: "roles-app", from: "roles", to: "app" },
    { id: "roles-scanner", from: "roles", to: "scanner" },
    { id: "app-db", from: "app", to: "db" },
    { id: "app-vault", from: "app", to: "vault" },
    { id: "scanner-vault", from: "scanner", to: "vault" },
    { id: "scanner-db", from: "scanner", to: "db" },
    { id: "scanner-github", from: "scanner", to: "github", gate: "key" },
  ],
  routes: [
    {
      id: "scan",
      name: "Refresh the data",
      steps: [
        { link: "member-roles", carry: "Refresh data", say: "A developer asks for the latest commits. Their session's signature is checked, not just that a cookie is there." },
        { link: "roles-scanner", carry: "Developer: allowed", say: "Scanning uses up the team's GitHub allowance, so it needs the developer role." },
        { link: "scanner-vault", back: true, carry: "Encrypted key", becomes: "Unlocked in memory", say: "The scanner fetches the GitHub key and unlocks it only for its own use." },
        { link: "scanner-github", carry: "Commits, every branch", say: "Every call to GitHub goes through one gateway that watches how much of the allowance is left." },
        { link: "scanner-github", back: true, carry: "New commits", say: "If the allowance runs low, the scan stops and is marked incomplete. It never passes off missing work as no work." },
        { link: "scanner-db", carry: "Saved, nothing lost", say: "New commits are saved, and the database itself refuses to replace known numbers with blanks." },
      ],
    },
    {
      id: "view",
      name: "Open the dashboard",
      steps: [
        { link: "member-roles", carry: "Show this month", say: "A team member opens the dashboard." },
        { link: "roles-app", carry: "Viewer: allowed", say: "Anyone signed in can look." },
        { link: "app-db", carry: "Add it up", say: "The numbers come from the app's own database, so GitHub isn't asked at all." },
        { link: "app-db", back: true, carry: "Totals by person", say: "The database does the adding." },
        { link: "roles-app", back: true, carry: "Charts", say: "The dashboard is drawn." },
        { link: "member-roles", back: true, carry: "This month's work", say: "The page is quick, and it keeps working when GitHub is down." },
      ],
    },
    {
      id: "refused",
      name: "Scan as a viewer",
      steps: [
        { link: "member-roles", carry: "Start a scan", becomes: "Not authorized", refused: true, say: "Refused. Hiding the button isn't the protection: the role is checked again where the scan would start." },
      ],
    },
    {
      id: "key",
      name: "Save a GitHub key",
      steps: [
        { link: "member-roles", carry: "New GitHub key", say: "A developer pastes a GitHub key into the settings." },
        { link: "roles-app", carry: "Developer: allowed", say: "Viewers can't reach these settings. The key is tried on GitHub first, so a bad one is never saved." },
        { link: "app-vault", carry: "GitHub key", becomes: "Encrypted", say: "It's encrypted before it's stored, in a table of its own, away from the settings that browsers receive." },
        { link: "app-vault", back: true, carry: "Four characters", say: "From now on the app shows only a four-character hint. No page or request gives the key back." },
      ],
    },
    {
      id: "demo",
      name: "Try the demo",
      steps: [
        { link: "visitor-demo", carry: "Just looking", say: "Anyone can open the demo without an account." },
        { link: "demo-sample", carry: "Read only", say: "It reads a separate file of made-up people and commits. It can't start a scan, change a setting or reach the GitHub key." },
      ],
    },
  ],
  protections: [
    { id: "signin", kind: "key", name: "Sign-in", at: ["member-roles"], detail: "Passwords are stored with argon2id, and an address gets ten attempts in 15 minutes. A wrong password and an unknown account look and take the same." },
    { id: "roles", kind: "rule", name: "Checked at the data", at: ["roles"], detail: "Each request checks the signed session and the role itself. The quick redirect at the front is a convenience and isn't trusted." },
    { id: "vault", kind: "lock", name: "The GitHub key is encrypted", at: ["vault", "app-vault", "scanner-vault"], detail: "AES-256-GCM, with a key that isn't in the database. A leaked backup alone doesn't give anyone your repositories." },
    { id: "gateway", kind: "code", name: "One way out", at: ["scanner", "scanner-github"], detail: "Everything the app asks GitHub goes through a single gateway that counts every request." },
    { id: "demo", kind: "mask", name: "The demo is separate", at: ["demo", "sample", "demo-sample"], detail: "The public demo has its own made-up data and its own read-only addresses. Real names and commits aren't in it." },
  ],
  limits:
    "Someone with both the database and the app's secret could unlock the GitHub key. Sign-in can be switched off for private networks, and then anyone who can reach the app sees everything.",
};

export default dashboard;
