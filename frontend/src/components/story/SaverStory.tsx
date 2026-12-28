"use client";

import Link from "next/link";
import { useState } from "react";
import { Coins, IdCard, ShareCertificate } from "@/components/street/props";
import { Button, Choices } from "@/components/ui";
import {
  castVote,
  claimProposalDistribution,
  claimRent,
  depositFunds,
  registerKYC,
  reinvestRent,
} from "@/lib/contracts";
import {
  DEMO_INVEST_PRESETS,
  DEMO_STEPS,
  demoStepIndex,
  deriveDemoStage,
  type DemoSnapshot,
  type DemoStage,
} from "@/lib/demoJourney";
import { countOf, partOfAHouse, sentenceStart, whatItBuys } from "@/lib/everyday";
import { formatCount, formatEUR } from "@/lib/format";
import { splitTitle } from "@/lib/homes";
import { storyPerson } from "@/lib/people";
import { logActivity } from "@/lib/sessionActivity";
import { runStoryAction } from "@/lib/stories";
import { markVoted } from "@/lib/votedStore";
import { SkipButton, StoriesAreOff, StoryFrame, StoryLoading, type StoryStep } from "./StoryFrame";
import { StoryEnd } from "./StoryEnd";
import { useStory, type Story } from "./useStory";

const SOFIE = storyPerson("saver");
const TABLE = { src: "/brand/illustrations/governance-table.png", width: 1898, height: 1428 };
const POT = { src: "/brand/illustrations/housing-fund.png", width: 707, height: 1095 };
const HOUSE = { src: "/brand/illustrations/house.png", width: 999, height: 963 };

export function SaverStory() {
  const story = useStory(SOFIE.accountIndex);
  const [amount, setAmount] = useState<number>(DEMO_INVEST_PRESETS[1]);

  if (story.mode === "live") return <StoriesAreOff />;
  if (!story.state) return <StoryLoading person={SOFIE} steps={DEMO_STEPS} story={story} />;

  const s = story.state.snapshot;
  const stage = deriveDemoStage(s);
  if (stage === "done") return <TheEnd snapshot={s} />;
  return (
    <StoryFrame
      person={SOFIE}
      steps={DEMO_STEPS}
      story={story}
      at={{ id: stage, step: demoStepIndex(stage), ...stepFor(stage, s, story, amount, setAmount) }}
    />
  );
}

function stepFor(
  stage: Exclude<DemoStage, "done">,
  s: DemoSnapshot,
  story: Story,
  amount: number,
  setAmount: (amount: number) => void
): Omit<StoryStep, "id" | "step"> {
  const { address, index } = s.account;
  const home = splitTitle(s.proposal.title);

  switch (stage) {
    case "verify":
      return {
        title: "You're Sofie, and you have some savings",
        body: (
          <p>
            You&apos;ve put {formatEUR(s.eurBalance)} aside and you&apos;d like it to do some good
            close to home. Before you can join, the fund needs to know that you&apos;re a real person.
          </p>
        ),
        scene: { drawing: <IdCard /> },
        actions: (
          <Button loading={story.busy} onClick={() => void story.act(() => registerKYC(address, true))}>
            Show my passport
          </Button>
        ),
        goodToKnow:
          "The fund only learns that you passed the check. It doesn't keep your passport. In this demo everyone passes.",
      };

    case "invest":
      return {
        title: "How much would you like to put in?",
        body: <p>Your money goes into one pot with everyone else&apos;s. The pot buys homes.</p>,
        scene: POT,
        actions: (
          <div className="space-y-6">
            <Choices
              legend="In a house, that pays for roughly"
              name="amount"
              value={amount}
              onChange={setAmount}
              options={DEMO_INVEST_PRESETS.map((euros) => ({
                value: euros,
                label: formatEUR(euros),
                detail: partOfAHouse(euros),
              }))}
            />
            <Button
              loading={story.busy}
              onClick={() =>
                void story.act(async () => {
                  await depositFunds(address, amount, index);
                  logActivity(address, "deposit", `You put ${formatEUR(amount)} into the fund`);
                })
              }
            >
              Put in {formatEUR(amount)}
            </Button>
          </div>
        ),
        goodToKnow:
          "Nobody else sees how much you put in. You can ask for it back as long as the fund has enough free money, so this isn't for next month's bills.",
      };

    case "vote": {
      const vote = (yes: boolean) =>
        void story.act(async () => {
          await castVote(address, s.proposal.id, yes, index);
          markVoted(address, s.proposal.id);
          logActivity(address, "vote", `You voted on ${home.name}`);
        });
      return {
        title: "Should the fund buy this home?",
        body: (
          <p>
            <strong className="text-text-1">
              {home.name}
              {home.place ? `, ${home.place}` : ""}.
            </strong>{" "}
            Twenty homes for people like nurses, teachers and bus drivers. The rent would stay capped
            for twenty years.{" "}
            <Link href={`/fund/${s.proposal.id}`} className="underline underline-offset-4">
              Read more about it
            </Link>
          </p>
        ),
        scene: TABLE,
        crowd: true,
        actions: (
          <div className="flex flex-wrap gap-3">
            <Button loading={story.busy} onClick={() => vote(true)}>
              Yes, buy it
            </Button>
            <Button variant="secondary" disabled={story.busy} onClick={() => vote(false)}>
              No, don&apos;t
            </Button>
          </div>
        ),
        goodToKnow:
          "Everyone has one vote, whether they put in five hundred or fifty thousand. Others see the count, never what you chose.",
      };
    }

    case "fund_home": {
      const { yesVotes, noVotes } = s.proposal;
      return {
        title: "Your vote is in",
        body: (
          <p>
            So far {countOf(yesVotes, "person", "people")} said yes and{" "}
            {noVotes === 0 ? "nobody" : countOf(noVotes, "person", "people")} said no. If more people say yes than no, the fund
            buys it.
          </p>
        ),
        scene: TABLE,
        crowd: true,
        actions: (
          <SkipButton
            story={story}
            onSkip={() => runStoryAction("fund_home")}
            why="Normally everyone gets time to vote. Here you can skip the wait."
          >
            Skip to the result
          </SkipButton>
        ),
      };
    }

    case "rejected":
      return {
        title: "The members said no",
        body: (
          <p>
            It was a tie, and a tie means no. The fund doesn&apos;t buy this home. Your money stays in
            the pot for another one.
          </p>
        ),
        scene: TABLE,
        crowd: true,
        actions: (
          <SkipButton story={story} onSkip={story.restart} why="Then you can see what happens when a home is bought.">
            Try it with a yes
          </SkipButton>
        ),
      };

    case "vote_expired":
      return {
        title: "This vote has closed",
        body: <p>It ended before you could vote. Start over to get a new one.</p>,
        scene: TABLE,
        crowd: true,
        actions: (
          <Button loading={story.busy} onClick={() => void story.restart()}>
            Start over
          </Button>
        ),
      };

    case "claim_shares":
      return {
        title: "Bought! This part is yours",
        body: (
          <p>
            The fund paid with money from everyone in the pot. {formatEUR(s.sharesClaimable)} of yours
            went into {home.name}, so you get {formatCount(s.sharesClaimable)} shares, one for each
            euro. The rest waits in the pot for the next home.
          </p>
        ),
        scene: { drawing: <ShareCertificate /> },
        actions: (
          <Button
            loading={story.busy}
            onClick={() =>
              void story.act(async () => {
                await claimProposalDistribution(s.proposal.id, address, index);
                logActivity(address, "payout-claim", `You received your shares in ${home.name}`);
              })
            }
          >
            Take my shares
          </Button>
        ),
        goodToKnow:
          "A share is a stake in the whole fund. It doesn't make you the owner of one of these homes, and its value can go down.",
      };

    case "collect_rent":
      return {
        title: "People move in and pay rent",
        body: (
          <p>
            All the rent from all the homes goes into one pot, and the members share it. If one
            household pays late, nobody has to carry that alone.
          </p>
        ),
        scene: HOUSE,
        actions: (
          <SkipButton
            story={story}
            onSkip={() => runStoryAction("collect_rent")}
            why="Rent comes in every month. Here you can skip ahead."
          >
            Skip ahead one year
          </SkipButton>
        ),
      };

    case "use_rent":
      return {
        title: `A year later, there's ${formatEUR(s.rentClaimable)} for you`,
        body: (
          <p>
            {sentenceStart(whatItBuys(s.rentClaimable))}, roughly. It&apos;s a small sum because most
            of your money is still waiting for a home. Will you take it, or leave it in the fund?
          </p>
        ),
        scene: { drawing: <Coins /> },
        actions: (
          <div className="flex flex-wrap gap-3">
            <Button
              loading={story.busy}
              onClick={() =>
                void story.act(async () => {
                  await claimRent(address, index);
                  logActivity(address, "rent-withdraw", `You took out ${formatEUR(s.rentClaimable)} of rent`);
                })
              }
            >
              Take it out
            </Button>
            <Button
              variant="secondary"
              disabled={story.busy}
              onClick={() =>
                void story.act(async () => {
                  await reinvestRent(address, index);
                  logActivity(address, "rent-reinvest", `You left ${formatEUR(s.rentClaimable)} of rent in the fund`);
                })
              }
            >
              Leave it in the fund
            </Button>
          </div>
        ),
        goodToKnow:
          "We aim for a modest, capped return. It depends on rent that people really pay, so it's never a promise.",
      };
  }
}

function TheEnd({ snapshot: s }: { snapshot: DemoSnapshot }) {
  return (
    <StoryEnd person={SOFIE} steps={DEMO_STEPS} title="That's what your savings did">
      <p>
        They helped buy homes for people you may never meet, and a little rent came back to you.{" "}
        {s.rentReinvested > 0
          ? "You left it in the fund, so it helps with the next home too."
          : "The rest of your money is still at work."}
      </p>
      <p>
        <Link href="/portfolio" className="font-bold text-text-1 underline underline-offset-4">
          See your share
        </Link>
      </p>
    </StoryEnd>
  );
}
