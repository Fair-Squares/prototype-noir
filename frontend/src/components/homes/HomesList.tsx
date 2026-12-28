"use client";

import Link from "next/link";
import { MiniHouse, type HouseLook } from "@/components/street/MiniHouse";
import { Alert, Button, NoticeBar } from "@/components/ui";
import { succeeded, useAction, type Action } from "@/hooks/useAction";
import { useSimulationMode } from "@/hooks/useSimulationMode";
import { createProposalFromListing, registerKYC, runMatchNext, type FundStats } from "@/lib/contracts";
import { countOf, sentenceStart } from "@/lib/everyday";
import { formatEUR } from "@/lib/format";
import { HOME_GROUPS, type Home, type HomeStage } from "@/lib/homes";
import { votingWindowFor } from "@/lib/proposalLifecycle";
import { CouncilAdvice } from "./CouncilAdvice";
import { useHomes, type HomesData } from "./useHomes";

const LOOK: Record<HomeStage, HouseLook> = {
  review: "planned",
  ready: "planned",
  voting: "lit",
  counting: "lit",
  waiting: "mint",
  owned: "teal",
  turned_down: "planned",
  voted_down: "planned",
};

function FundSentence({ stats }: { stats: FundStats }) {
  return (
    <p className="max-w-[44rem] text-[1.1875rem] leading-relaxed">
      The members have put in <strong>{formatEUR(stats.totalDeposits)}</strong> so far.{" "}
      {formatEUR(stats.totalAllocated)} of it is in homes
      {stats.totalInDefi > 0 ? <>, {formatEUR(stats.totalInDefi)} is kept aside as a reserve</> : null} and{" "}
      {formatEUR(stats.available)} is free for the next ones.
    </p>
  );
}

function statusLine(home: Home): string {
  const { proposal } = home;
  switch (home.stage) {
    case "voting": {
      if (!proposal) throw new Error(`${home.key} is being voted on without a vote`);
      const votes = proposal.yesVotes + proposal.noVotes;
      const time = votingWindowFor(proposal);
      const soFar = votes === 0 ? "Nobody has voted yet" : `${sentenceStart(countOf(votes, "vote"))} so far`;
      // Block counts mean nothing to a visitor, so only clock time is shown.
      return time.kind === "timestamp" ? `${soFar}, ${time.remainingLabel} left.` : `${soFar}.`;
    }
    case "counting":
      return "Voting has ended. The result still has to be recorded.";
    case "review":
      return "The housing council hasn't given its advice yet.";
    case "ready":
      return "The housing council approved it. The members can vote as soon as someone opens the vote.";
    case "waiting":
      return home.affordable === false
        ? "The members said yes, but there isn't enough free money yet."
        : "The members said yes.";
    case "owned":
      return "Bought by the members together.";
    case "turned_down":
      return "The housing council advised against it.";
    case "voted_down":
      return "The members voted against it.";
  }
}

function HomeRow({ home, data, action }: { home: Home; data: HomesData; action: Action }) {
  const { me } = data;
  const listing = home.listing;
  const openVote = async () => {
    if (!me || !listing) throw new Error("Pick who you are first.");
    succeeded(
      await createProposalFromListing(
        me.account.address,
        listing.id,
        listing.title ?? home.name,
        `Offered by its owner for ${formatEUR(listing.askEur)} and approved by the housing council.`,
        me.account.index
      )
    );
    return `The members can vote on ${home.name} now.`;
  };

  return (
    <li className="border-t border-border-strong py-6">
      <div className="flex gap-4 sm:gap-6">
        <MiniHouse look={LOOK[home.stage]} className="mt-1 h-11 w-12 sm:h-14 sm:w-16" />
        <div className="min-w-0 flex-1 sm:flex sm:items-start sm:justify-between sm:gap-8">
          <div>
            <h3 className="font-display text-[1.25rem] font-extrabold leading-tight sm:text-[1.375rem]">
              {home.proposal ? (
                <Link href={`/fund/${home.proposal.id}`} className="underline-offset-4 hover:underline">
                  {home.name}
                </Link>
              ) : (
                home.name
              )}
            </h3>
            {home.place ? <p className="text-text-2">{home.place}</p> : null}
            <p className="mt-2 max-w-[36rem] text-text-2">{statusLine(home)}</p>
          </div>
          <p className="mt-2 shrink-0 sm:mt-0.5 sm:text-right">
            <span className="block text-[1.1875rem] font-bold tabular-nums">{formatEUR(home.priceEur)}</span>
            <span className="text-[0.9375rem] text-text-2">
              {home.proposal ? (home.stage === "owned" ? "from the fund" : "asked from the fund") : "asking price"}
            </span>
          </p>
        </div>
      </div>
      <div className="sm:pl-[5.5rem]">
        {home.stage === "voting" ? (
          <Button href={`/fund/${home.proposal?.id}`} variant="secondary" className="mt-4">
            Look and vote
          </Button>
        ) : null}
        {home.stage === "ready" && me?.profile.isInvestor ? (
          <Button
            variant="secondary"
            className="mt-4"
            loading={action.busy === `open-${home.key}`}
            disabled={action.busy !== null}
            onClick={() => void action.run(`open-${home.key}`, openVote)}
          >
            Open the vote
          </Button>
        ) : null}
        {home.stage === "review" && me?.profile.isCouncil ? (
          <CouncilAdvice home={home} me={me.account} action={action} />
        ) : null}
      </div>
    </li>
  );
}

function CouncilHint({ data, action }: { data: HomesData; action: Action }) {
  const live = useSimulationMode() === "live";
  const { me } = data;
  if (me?.profile.isCouncil) return null;
  if (!live) {
    return (
      <p className="border-t border-border-strong py-5 text-text-2">
        How does the council decide?{" "}
        <Link href="/demo/council" className="font-bold text-text-1 underline underline-offset-4">
          Step into Samir&apos;s shoes
        </Link>
      </p>
    );
  }
  if (!me) return null;
  return (
    <Button
      variant="secondary"
      loading={action.busy === "join-council"}
      disabled={action.busy !== null}
      onClick={() =>
        void action.run("join-council", async () => {
          succeeded(await registerKYC(me.account.address, true, ["council"]));
          return "You're on the housing council now.";
        })
      }
    >
      Join the housing council
    </Button>
  );
}

/** Buys the approved home with the best advice. Anyone may press the button. */
function BuyNext({ homes, action }: { homes: Home[]; action: Action }) {
  if (!homes.some((h) => h.affordable)) return null;
  const buy = async () => {
    const result = succeeded(await runMatchNext());
    const bought = homes.find((h) => h.proposal?.id === result.fundedProposalId);
    return bought ? `The fund bought ${bought.name}.` : "The fund bought the next home.";
  };
  return (
    <div className="border-t border-border-strong py-5">
      <Button loading={action.busy === "buy"} disabled={action.busy !== null} onClick={() => void action.run("buy", buy)}>
        Buy the next home
      </Button>
      <p className="mt-3 max-w-[40rem] text-[0.9375rem] text-text-2">
        There&apos;s enough free money. The home with the best advice from the council goes first, whoever
        presses the button.
      </p>
    </div>
  );
}

export function HomesList() {
  const { data, error, reload } = useHomes();
  const action = useAction(reload);

  if (error) {
    return (
      <Alert tone="danger" title="The homes didn't load">
        {error} Reload the page to try again.
      </Alert>
    );
  }
  if (!data) return <p className="text-text-2">Loading the homes…</p>;

  return (
    <>
      <FundSentence stats={data.stats} />
      <div className="mt-12 space-y-14">
        {HOME_GROUPS.map((group) => {
          const homes = data.homes.filter((h) => group.stages.includes(h.stage));
          if (homes.length === 0) return null;
          return (
            <section key={group.title}>
              <h2>{group.title}</h2>
              <p className="mb-5 mt-1.5 max-w-[40rem] text-text-2">{group.note}</p>
              <ul>
                {homes.map((home) => (
                  <HomeRow key={home.key} home={home} data={data} action={action} />
                ))}
              </ul>
              {group.stages.includes("review") ? <CouncilHint data={data} action={action} /> : null}
              {group.stages.includes("waiting") ? <BuyNext homes={homes} action={action} /> : null}
            </section>
          );
        })}
      </div>
      <NoticeBar action={action} />
    </>
  );
}
