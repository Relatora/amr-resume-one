"use client";

import { useCallback, useState } from "react";
import type { ProjectEntry } from "@/lib/types";
import OrbitIntro from "@/components/intro/OrbitIntro";
import StillIntro from "@/components/intro/StillIntro";

// The intro on phones and tablets. OrbitIntro is the film; StillIntro is one
// quiet sheet for visitors who asked for reduced motion and for browsers
// without WebGL2. The ad-style spot in ProjectIntro is for desktops only: it
// moves large tilted and blurred page layers, and Chrome on Android drops
// pieces of those for a frame at a time.

interface Props {
  projects: ProjectEntry[];
  brand: string;
  onClose: () => void;
}

export default function PhoneIntro(props: Props) {
  const [still, setStill] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const onFail = useCallback(() => setStill(true), []);
  return still ? <StillIntro {...props} /> : <OrbitIntro {...props} onFail={onFail} />;
}
