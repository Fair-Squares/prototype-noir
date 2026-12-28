import type { Metadata } from "next";
import { HomeRecords } from "@/components/reference/HomeRecords";
import { ParametersPanel } from "@/components/reference/ParametersPanel";
import { Page, PageIntro } from "@/components/shell/Page";

export const metadata: Metadata = {
  title: "For the technically curious",
  description:
    "The technical side of the Fair Squares prototype: network parameters, contract addresses, voting rules, formulas and the raw record of every home.",
  alternates: { canonical: "/reference" },
};

export default function ReferencePage() {
  return (
    <Page>
      <PageIntro title="For the technically curious">
        <p>
          Settings, formulas and raw records, in the prototype&apos;s own terms. You don&apos;t need any of this
          to follow the demo.{" "}
          <a href="https://github.com/Fair-Squares/prototype-noir" className="text-text-1 underline underline-offset-4">
            The source code is public.
          </a>
        </p>
      </PageIntro>
      <div className="mt-10 space-y-10">
        <ParametersPanel />
        <HomeRecords />
      </div>
    </Page>
  );
}
