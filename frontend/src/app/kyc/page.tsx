import type { Metadata } from "next";
import { JoinFund } from "@/components/person/JoinFund";
import { Page, PageIntro } from "@/components/shell/Page";

export const metadata: Metadata = {
  title: "Become a member",
  description:
    "How someone would join a community-owned housing fund: one private check that they're a real adult, without handing over a copy of their passport. A demo in which everyone passes.",
  alternates: { canonical: "/kyc" },
};

export default function JoinPage() {
  return (
    <Page>
      <div className="mb-10">
        <PageIntro title="Become a member">
          <p>You do this once. After that you can put money in and vote.</p>
        </PageIntro>
      </div>
      <JoinFund />
    </Page>
  );
}
