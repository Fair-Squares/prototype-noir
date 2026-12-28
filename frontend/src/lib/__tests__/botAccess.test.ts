import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { SITE_URL } from "../site";

const publicFile = (name: string) => readFileSync(new URL(`../../../public/${name}`, import.meta.url), "utf8");

describe("search engines and AI assistants", () => {
  it("are welcome everywhere", () => {
    const robots = publicFile("robots.txt");
    expect(robots).not.toMatch(/^Disallow:\s*\S/m);
    expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });

  it("find every page of the sitemap that llms.txt links to", () => {
    const listed = new Set(sitemap().map((entry) => entry.url));
    const links = [...publicFile("llms.txt").matchAll(/\((https:\/\/proto\.[^)\s]+)\)/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(listed, link).toContain(new URL(link).href);
  });

  it("read that this is a demo without real money", () => {
    expect(publicFile("llms.txt")).toMatch(/no real money/i);
  });

  it("get the text of a page in its place, without running scripts", () => {
    // React moves the content of a large boundary to a hidden block after the
    // footer. A boundary around every page would hide them all from crawlers.
    const layout = readFileSync(new URL("../../app/layout.tsx", import.meta.url), "utf8");
    expect(layout).not.toContain("<Suspense");
  });
});
