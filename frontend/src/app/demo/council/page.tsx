import type { Metadata } from "next";
import { CouncilStory } from "@/components/story/CouncilStory";

export const metadata: Metadata = {
  title: "Samir's story: I check the homes",
  description: "Visit a house for the housing council of a community-owned fund and advise the members. A demo with an example house.",
  alternates: { canonical: "/demo/council" },
};

export default function Page() {
  return <CouncilStory />;
}
