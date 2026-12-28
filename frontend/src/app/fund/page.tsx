import type { Metadata } from "next";
import { HomesList } from "@/components/homes/HomesList";
import { Page, PageIntro } from "@/components/shell/Page";
import { Button } from "@/components/ui";

export const metadata: Metadata = {
  title: "Homes",
  description:
    "The example homes of the Fair Squares demo: which ones the members are voting on, which ones the housing council is checking, and which ones the fund owns.",
  alternates: { canonical: "/fund" },
};

export default function HomesPage() {
  return (
    <Page>
      <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <PageIntro title="Homes">
          <p>
            Owners offer a home, the housing council checks it and the members vote. If they say yes,
            the fund buys it and caps the rent. All homes here are examples.
          </p>
        </PageIntro>
        <Button href="/fund/submit" variant="secondary" className="shrink-0 self-start lg:self-auto">
          Offer a home
        </Button>
      </div>
      <HomesList />
    </Page>
  );
}
