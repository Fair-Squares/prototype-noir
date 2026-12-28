import type { Metadata } from "next";
import { SaverStory } from "@/components/story/SaverStory";

export const metadata: Metadata = {
  title: "Sofie's story: I have some savings",
  description: "Put made-up money into a housing fund owned by its members, vote on a home, receive shares and see rent come back. A three-minute demo, no real money.",
  alternates: { canonical: "/demo/saver" },
};

export default function Page() {
  return <SaverStory />;
}
