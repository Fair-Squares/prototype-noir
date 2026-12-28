import type { Metadata } from "next";
import { OfferForm } from "@/components/homes/OfferForm";
import { Page, PageIntro } from "@/components/shell/Page";

export const metadata: Metadata = {
  title: "Offer a home",
  description:
    "Try what it's like to offer a home to a community-owned housing fund: name a price, add the papers, and wait for the housing council and the members' vote. A demo, nothing is sold.",
  alternates: { canonical: "/fund/submit" },
};

export default function OfferPage() {
  return (
    <Page>
      <PageIntro title="Offer a home">
        <p>
          Sell to people who want to keep the home affordable. In this demo anyone can try it. Please
          don&apos;t use the address of a real home.
        </p>
      </PageIntro>
      <div className="mt-10">
        <OfferForm />
      </div>
    </Page>
  );
}
