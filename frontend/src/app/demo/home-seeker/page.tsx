import type { Metadata } from "next";
import { SeekerStory } from "@/components/story/SeekerStory";

export const metadata: Metadata = {
  title: "Amira's story: we need a home",
  description: "See what a home owned by a community fund, with a cap on the rent, would mean for a family. A demo with example homes; no real home is on offer.",
  alternates: { canonical: "/demo/home-seeker" },
};

export default function Page() {
  return <SeekerStory />;
}
