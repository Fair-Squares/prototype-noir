import type { MetadataRoute } from "next";
import { STORY_PEOPLE } from "@/lib/people";
import { SITE_URL } from "@/lib/site";

const PAGES = ["/", ...STORY_PEOPLE.map((p) => p.href), "/learn", "/fund", "/fund/submit", "/portfolio", "/kyc", "/reference"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({ url: new URL(path, SITE_URL).href }));
}
