import type { Check } from "@/data/architecture/types";

// One small sign per kind of check, drawn on a 16-unit square.
const PATHS: Record<Check, string> = {
  key: "M10.5 2.5a3 3 0 1 1-2.4 4.8L3.5 12v1.5H5.5V12H7v-1.5l1.6-1.6M11 5.2v.1",
  rule: "M2.5 3.5h11L9.6 8.4v4.1L6.4 13.5V8.4z",
  mask: "M1.8 8S4 4 8 4s6.2 4 6.2 4-.7 1.3-2 2.4M9.8 11.8c-.6.1-1.1.2-1.8.2-4 0-6.2-4-6.2-4s.5-1 1.5-2M2.5 2.5l11 11",
  lock: "M4 7.2h8v6H4zM5.5 7.2V5a2.5 2.5 0 0 1 5 0v2.2",
  person: "M8 7.5a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8zM3.2 13.5c.4-2.6 2.2-4 4.8-4s4.4 1.4 4.8 4",
  code: "M5.8 4.5 2.5 8l3.3 3.5M10.2 4.5 13.5 8l-3.3 3.5",
};

export default function CheckIcon({ kind, className }: { kind: Check; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[kind]} />
    </svg>
  );
}
