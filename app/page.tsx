import content from "@/data/content.json";
import type { ResumeContent } from "@/lib/types";
import App from "@/components/App";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

// Tells search engines who the page is about and which profiles are the same
// person. Everything comes from what the page itself says.
function profile({ personal, experience, education, skills }: ResumeContent) {
  const [job] = experience;
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${SITE_URL}/`,
    mainEntity: {
      "@type": "Person",
      name: personal.name,
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      jobTitle: job.title,
      worksFor: { "@type": "Organization", name: job.org },
      alumniOf: education.map((e) => ({ "@type": "CollegeOrUniversity", name: e.institution })),
      address: { "@type": "PostalAddress", addressCountry: "CA" },
      knowsAbout: [...(personal.keywords ?? []), ...(skills.find((s) => s.id === "ai")?.items ?? [])],
      sameAs: [personal.linkedin, personal.github].filter(Boolean),
    },
  };
}

export default function Page() {
  const resume = content as ResumeContent;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(profile(resume)).replace(/</g, "\\u003c"),
        }}
      />
      <App initial={resume} />
    </>
  );
}
