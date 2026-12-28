import type { Metadata } from "next";
import { Page, PageIntro } from "@/components/shell/Page";
import { MyShareView } from "@/components/share/MyShareView";

export const metadata: Metadata = {
  title: "My share",
  description:
    "What a member of the Fair Squares demo sees: the money they put in, the shares they hold, the rent that's waiting, and how to take money out again. All of it is made up.",
  alternates: { canonical: "/portfolio" },
};

export default function MySharePage() {
  return (
    <Page>
      <div className="mb-10">
        <PageIntro title="My share">
          <p>Your money in the fund, and what it brought in.</p>
        </PageIntro>
      </div>
      <MyShareView />
    </Page>
  );
}
