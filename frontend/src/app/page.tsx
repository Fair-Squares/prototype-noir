import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/shell/JsonLd";
import { Page } from "@/components/shell/Page";
import { Street } from "@/components/street/Street";
import { DEMO_DESCRIPTION, ORGANIZATION_ID, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "Fair Squares demo: step inside the housing fund" },
  alternates: { canonical: "/" },
};

/** A name in the circle, linked to that person's story. */
function Person({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="underline decoration-fs-teal decoration-[3px] underline-offset-[6px] hover:decoration-fs-magenta">
      {children}
    </Link>
  );
}

export default function StoriesPage() {
  return (
    <>
      <JsonLd
        data={{
          "@type": "WebApplication",
          "@id": `${SITE_URL}/#demo`,
          name: "Fair Squares demo",
          url: `${SITE_URL}/`,
          description: DEMO_DESCRIPTION,
          applicationCategory: "EducationalApplication",
          operatingSystem: "Any",
          inLanguage: "en",
          isAccessibleForFree: true,
          publisher: { "@type": "Organization", "@id": ORGANIZATION_ID, name: "Fair Squares", url: "https://fair-squares.nl/" },
        }}
      />
      <Page className="lg:pt-16">
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-12">
          <h1 className="max-w-[13ch] text-[clamp(2.5rem,7vw,4.5rem)] leading-[0.98]">
            Homes that belong to the neighbourhood
          </h1>
          <p className="mt-6 max-w-[27rem] text-[1.1875rem] leading-relaxed text-text-2 lg:mt-0 lg:pb-1">
            Fair Squares is developing a housing fund that its members own. Knock on a door and see how it works
            for the person who lives there. It takes about three minutes, with made-up money.
          </p>
        </div>
        <div className="mt-12 lg:mt-16">
          <Street />
        </div>
      </Page>

      <section className="band-mint" aria-labelledby="circle">
        <Page className="lg:py-20">
          <h2 id="circle">How they need each other</h2>
          <p className="mt-6 max-w-[56rem] font-display text-[clamp(1.375rem,3vw,2.125rem)] font-extrabold leading-[1.35]">
            <Person href="/demo/seller">Henk</Person> offers a house to the fund.{" "}
            <Person href="/demo/council">Samir</Person> and the housing council check whether it is a
            good one. <Person href="/demo/saver">Sofie</Person> and the other members vote on it, and
            buy it together. <Person href="/demo/home-seeker">Amira</Person> and the children move in,
            for a rent that stays capped. That rent goes back to the members.
          </p>
        </Page>
      </section>

      <Page className="lg:py-20">
        <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
          <h2>What this demo is, and what it isn&apos;t</h2>
          <dl className="divide-y divide-border border-y border-border">
            {[
              ["The homes and the money are made up.", "You can press every button. Nothing you do here costs or earns anything."],
              ["Savings are never free of risk.", "Rent can come in late and homes can lose value. We aim for a modest, capped return, and we can't promise it."],
              ["A share is part of the fund, not of a house.", "Members own the fund together. Nobody owns the front door of one particular home."],
              ["The rules are written as software.", "A program counts the votes, splits the shares and refuses rent above the cap. This demo imitates it. Contracts, repairs and choosing tenants still need people."],
            ].map(([term, detail]) => (
              <div key={term} className="py-5 sm:grid sm:grid-cols-[1fr_1.25fr] sm:gap-8">
                <dt className="font-bold">{term}</dt>
                <dd className="mt-1 text-text-2 sm:mt-0">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Page>
    </>
  );
}
