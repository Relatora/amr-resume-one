// What one project's architecture diagram is made of (see
// components/architecture). Everything stated here has to be true of the
// project's code or docs: the diagram is read as a claim about how it is built.
//
// Parts sit on a grid. `along` runs from the outside world inward: left to
// right on wide screens, top to bottom on phones. `across` is the lane, 0 to 2.

export type Check = "key" | "rule" | "mask" | "lock" | "person" | "code";

export interface Part {
  id: string;
  name: string;
  note: string;
  along: number;
  across: number;
  // A part whose whole job is to protect something is drawn as a guard.
  guard?: Check;
}

export interface Zone {
  name: string;
  along: [number, number];
  across: [number, number];
  // Outside is drawn open. Everything else has a wall around it.
  outside?: boolean;
}

export interface Link {
  id: string;
  from: string;
  to: string;
  // A checkpoint in the middle of the link, where it crosses a wall.
  gate?: Check;
  // Runs around the edge of the diagram instead of through it. Lane 0 only.
  around?: boolean;
  optional?: boolean;
}

export interface Step {
  link: string;
  // Travels from `to` to `from`: an answer coming back.
  back?: boolean;
  // What the packet says while it travels, and what it says once it arrives.
  carry: string;
  becomes?: string;
  // The packet is refused where it arrives, and the route ends there.
  refused?: boolean;
  say: string;
}

export interface Route {
  id: string;
  name: string;
  steps: Step[];
}

export interface Protection {
  id: string;
  kind: Check;
  name: string;
  detail: string;
  // The links and parts it lives at, lit up when it is picked.
  at: string[];
}

export interface Architecture {
  summary: string;
  zones: Zone[];
  parts: Part[];
  links: Link[];
  routes: Route[];
  protections: Protection[];
  // What it does not do yet, said plainly.
  limits: string;
}
