"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ARCHITECTURES } from "@/data/architecture";
import type { Architecture } from "@/data/architecture/types";

const ArchitectureDialog = dynamic(() => import("./ArchitectureDialog"), { ssr: false });

// Opens a project's architecture diagram. Projects without one show nothing.
export default function ArchitectureButton({
  id,
  name,
  accent,
  className,
}: {
  id: string;
  name: string;
  accent: string;
  className?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [architecture, setArchitecture] = useState<Architecture | null>(null);
  const load = ARCHITECTURES[id];
  if (!load) return null;

  const close = () => {
    setArchitecture(null);
    // Back to where they were, once the dialog has let go of the page.
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  };

  return (
    <>
      <button ref={button} className={className} onClick={() => load().then(setArchitecture)}>
        See how it&apos;s built
      </button>
      {architecture && (
        <ArchitectureDialog name={name} accent={accent} architecture={architecture} onClose={close} />
      )}
    </>
  );
}
