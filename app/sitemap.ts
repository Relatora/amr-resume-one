import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Built with each deploy, which is when the content last changed.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, lastModified: new Date() }];
}
