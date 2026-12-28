import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Page, PageIntro } from "@/components/shell/Page";
import { MiniHouse, type HouseLook } from "@/components/street/MiniHouse";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How a housing fund owned by its members works, in plain words: who offers homes, who decides, where the rent goes, what stays private, and what this prototype can't do yet.",
  alternates: { canonical: "/learn" },
};

/** The house gets built along the way. */
const STEPS: ReadonlyArray<{ look: HouseLook; title: string; body: string }> = [
  {
    look: "planned",
    title: "People put money into one pot",
    body: "Anyone who passes one identity check can join, with a small or a large amount. The pot belongs to its members.",
  },
  {
    look: "planned",
    title: "An owner offers a home",
    body: "They name a price and add a valuation and a building inspection. The housing council looks at the state of the home, the price and the need. One no from the council stops it.",
  },
  {
    look: "lit",
    title: "The members vote",
    body: "Everyone with money in the fund has one vote, however much they put in. The vote is also about the rent ceiling and how long it holds.",
  },
  {
    look: "teal",
    title: "The fund buys it",
    body: "Members whose money was used get shares in the fund. Small savers get a part set aside for them, so large amounts can't push them out.",
  },
  {
    look: "magenta",
    title: "People move in, and the rent comes back",
    body: "All rent goes into one pot and is shared among the members. If one household pays late, everyone gets a little less and nobody carries it alone. Members take the rent out or leave it in for the next home.",
  },
];

const WORDS: ReadonlyArray<{ word: string; meaning: string }> = [
  { word: "Share", meaning: "Your stake in the whole fund. You get shares when your money helps buy a home. A share isn't a piece of one particular house, and it can lose value." },
  { word: "Capped return", meaning: "Members can earn something, up to a limit. The limit is what keeps the rent down. It's a goal, not a guarantee." },
  { word: "Rent ceiling", meaning: "The highest rent for a home, agreed by the members for a number of years." },
  { word: "Housing council", meaning: "People with knowledge of homes and neighbourhoods who check an offer before the members vote. They can stop a purchase, but they can't spend money on their own." },
  { word: "Reserve", meaning: "Money the fund keeps aside instead of spending it all on homes." },
];

const NOT_YET = [
  "Real money. Nothing in this demo goes to or from a bank.",
  "Rental contracts, repairs and saving up for maintenance.",
  "Deciding who gets a home. Residents, members and the city have to agree on that.",
  "The legal side, such as the notary, the land and the rules for investors.",
  "Checking that a home is worth its price. That stays the work of people.",
];

function Split({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-8">
      <h2>{title}</h2>
      <div className="max-w-[42rem]">{children}</div>
    </section>
  );
}

export default function HowItWorksPage() {
  return (
    <>
      <Page className="lg:pb-20">
        <PageIntro title="How it works">
          <p>
            Homes usually belong to whoever can pay most for them. Here, a group of people buys them
            together, keeps the rent down and shares what comes in.
          </p>
        </PageIntro>
        <ol className="mt-12 max-w-[46rem]">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-5 sm:gap-8">
              <span className="flex flex-col items-center">
                <MiniHouse look={step.look} className="h-14 w-16" />
                {i < STEPS.length - 1 ? <span aria-hidden="true" className="w-[3px] flex-1 bg-text-1" /> : null}
              </span>
              <div className="pb-10 pt-2">
                <h2>{step.title}</h2>
                <p className="mt-2 text-text-2">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-[1.125rem]">
          Rather see it than read it?{" "}
          <Link href="/" className="font-bold underline underline-offset-4">
            Follow one of the four stories
          </Link>
        </p>
      </Page>

      <section id="privacy" className="band-mint" aria-labelledby="open-books">
        <Page className="lg:py-20">
          <h2 id="open-books" className="text-[clamp(1.75rem,4vw,2.75rem)] font-black">
            Open books, private lives
          </h2>
          <p className="mt-4 max-w-[42rem] text-[1.1875rem] leading-relaxed">
            A fund that belongs to everyone should be easy to check. What you earn, own or vote is nobody
            else&apos;s business. The technology behind the prototype keeps those two apart.
          </p>
          <div className="mt-10 grid gap-10 sm:grid-cols-2">
            <div>
              <h3>What everyone can see</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5">
                <li>How much money is in the pot, and what it was spent on</li>
                <li>Which homes were offered, approved and bought</li>
                <li>How many people voted yes and no</li>
                <li>The rent ceiling of each home</li>
                <li>The rules themselves, because the code is public</li>
              </ul>
            </div>
            <div>
              <h3>What only you can see</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5">
                <li>How much you put in and how many shares you hold</li>
                <li>What you voted</li>
                <li>How much rent you received</li>
                <li>Your passport, which never leaves your phone</li>
              </ul>
            </div>
          </div>
        </Page>
      </section>

      <Page className="space-y-16 lg:py-20">
        <Split title="What the technology does, and what it can't">
          <div className="space-y-4 text-text-2">
            <p>
              The prototype keeps its books on a shared network of computers instead of on one
              company&apos;s server. No single party can quietly change them. The rules are part of those
              books, so a second vote or a rent above the ceiling is refused, whoever tries.
            </p>
            <p>
              You can prove something without showing it: that you&apos;re an adult, that you have money in
              the fund, that you haven&apos;t voted yet. The network checks the proof and learns nothing
              else.
            </p>
            <p>
              There are limits. The network only knows what people tell it, so it can&apos;t see a leaking
              roof. Someone who studies the books closely can still notice that several actions came from the
              same, unnamed member. The prototype also has ways to take part in public, for people who want to.
            </p>
            <p>
              This demo on the web is an imitation of that prototype. Your steps are only kept in your own
              browser, for a day. Fair Squares isn&apos;t tied to one network or supplier.
            </p>
          </div>
        </Split>

        <Split title="What we haven't built yet">
          <ul className="list-disc space-y-2 pl-5 text-text-2">
            {NOT_YET.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-5 text-text-2">
            We want to work this out with a first real project. The fund isn&apos;t open yet.{" "}
            <a href="https://fair-squares.nl/find-us" className="font-bold text-text-1 underline underline-offset-4">
              Talk to us about homes in your town
            </a>
          </p>
        </Split>

        <Split title="Words you'll come across">
          <dl className="divide-y divide-border border-y border-border">
            {WORDS.map(({ word, meaning }) => (
              <div key={word} className="py-4 sm:grid sm:grid-cols-[1fr_2.2fr] sm:gap-6">
                <dt className="font-bold">{word}</dt>
                <dd className="text-text-2">{meaning}</dd>
              </div>
            ))}
          </dl>
        </Split>

        <Split title="Read on">
          <p className="text-text-2">
            The reasoning, the sources and the risks are in our{" "}
            <a href="https://fair-squares.nl/whitepaper" className="font-bold text-text-1 underline underline-offset-4">
              whitepaper
            </a>
            . The settings and formulas of this prototype are on the page{" "}
            <Link href="/reference" className="font-bold text-text-1 underline underline-offset-4">
              for the technically curious
            </Link>
            .
          </p>
        </Split>
      </Page>
    </>
  );
}
