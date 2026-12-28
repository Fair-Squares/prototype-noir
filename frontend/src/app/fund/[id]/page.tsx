import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HomeDetail } from "@/components/homes/HomeDetail";
import { Page } from "@/components/shell/Page";

// Each visitor has their own demo, so these pages differ from one visitor to
// the next and have nothing lasting for a search engine to keep.
export const metadata: Metadata = {
  title: "An example home",
  description: "One example home in the Fair Squares demo: what it costs, what happens to the rent, and the members' vote.",
  robots: { index: false, follow: true },
};

export default async function HomePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return (
    <Page>
      <HomeDetail id={Number(id)} />
    </Page>
  );
}
