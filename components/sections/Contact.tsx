"use client";

import { useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { useContent } from "@/components/providers/ContentProvider";
import { fadeUp } from "@/lib/motion";
import ResumeMenu from "@/components/ui/ResumeMenu";
import { OCEAN, PaperWaves } from "@/components/paper/Paper";
import { LinkedInIcon } from "@/components/ui/BrandIcons";

// The page is built once and read for months, so the year has to come from the
// visitor's clock; left out until then, or it would clash with the built page.
const never = () => () => {};
const useYear = () => useSyncExternalStore(never, () => new Date().getFullYear(), () => null);

export default function Contact() {
  const year = useYear();
  const { content } = useContent();
  const { personal } = content;

  return (
    <section id="contact" className="relative scroll-mt-20 overflow-hidden py-24 [.light_&]:pb-0">
      <div className="pointer-events-none absolute -bottom-40 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-violet-500/10 blur-3xl" />
      <motion.div
        variants={fadeUp}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
        className="relative z-20 mx-auto max-w-3xl px-4 text-center sm:px-6"
      >
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-teal">
          Contact
        </p>
        <h2 className="font-display mt-3 text-3xl font-bold sm:text-5xl">
          Let&apos;s build something{" "}
          <span className="gradient-text">great</span>.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink-dim sm:text-base">
          Whether it&apos;s cloud architecture, a full-stack product, or an
          AI-accelerated workflow - I&apos;d love to hear about it.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <a
            href={`mailto:${personal.email}`}
            className="press rounded-lg bg-gradient-to-r from-teal-400 via-violet-400 to-amber-400 px-6 py-3 text-sm font-semibold text-on-accent transition hover:opacity-90 hover:shadow-lg hover:shadow-violet-400/20 active:scale-[0.98]"
          >
            {personal.email}
          </a>
          <ResumeMenu className="px-6 py-3" />
          {personal.linkedin && (
            <a
              href={personal.linkedin}
              target="_blank"
              rel="noreferrer"
              className="press inline-flex items-center gap-2 rounded-lg border border-line px-6 py-3 text-sm font-semibold text-ink transition hover:border-teal-400/50 hover-veil"
            >
              <LinkedInIcon />
              LinkedIn
            </a>
          )}
        </div>
        <p className="mt-16 text-xs text-ink-dim">
          © {year} {personal.name} · Built with Next.js,
          Tailwind & Framer Motion
        </p>
        {/* Which build this is, to tell at a glance whether a deploy is live. */}
        <p className="mt-2 font-mono text-xs text-ink-dim">
          v{process.env.APP_VERSION}
        </p>
      </motion.div>
      {/* The page ends at sea in the light theme: the paper sun sinks to
          set behind these waves as the visitor reaches the bottom. */}
      <div className="relative z-10 mt-16 hidden [.light_&]:block">
        <PaperWaves layers={OCEAN} height={220} className="h-40 sm:h-56" />
      </div>
    </section>
  );
}
