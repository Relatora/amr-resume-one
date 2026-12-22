import type { NextConfig } from "next";
import { version } from "./package.json";

const nextConfig: NextConfig = {
  // Shown in the footer, so anyone can tell which build they are looking at.
  // The commit and date change on every deploy; bump the version in
  // package.json for changes worth naming.
  env: {
    APP_VERSION: version,
    APP_COMMIT: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    APP_BUILT: new Date().toISOString().slice(0, 10),
  },
  // docs/resumes is outside the build graph: the /resume/[role] handler reads
  // the PDFs at runtime, so tell the tracer to ship them with that route.
  // Route keys are globs, so "/resume/**" covers the dynamic [role] segment.
  outputFileTracingIncludes: {
    "/resume/**": ["./docs/resumes/*.pdf"],
  },
};

export default nextConfig;
