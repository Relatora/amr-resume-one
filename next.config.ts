import type { NextConfig } from "next";
import { version } from "./package.json";

const nextConfig: NextConfig = {
  // Shown in the footer, so anyone can tell which build they are looking at.
  // Bump the version in package.json with every change that goes live.
  env: {
    APP_VERSION: version,
  },
  // docs/resumes is outside the build graph: the /resume/[role] handler reads
  // the PDFs at runtime, so tell the tracer to ship them with that route.
  // Route keys are globs, so "/resume/**" covers the dynamic [role] segment.
  outputFileTracingIncludes: {
    "/resume/**": ["./docs/resumes/*.pdf"],
  },
};

export default nextConfig;
