import type { Metadata } from "next";
import { SellerStory } from "@/components/story/SellerStory";

export const metadata: Metadata = {
  title: "Henk's story: I'm selling my house",
  description: "Offer a house to a community-owned housing fund and follow it through the check, the vote and the sale. A demo with made-up money.",
  alternates: { canonical: "/demo/seller" },
};

export default function Page() {
  return <SellerStory />;
}
