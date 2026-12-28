"use client";

import Link from "next/link";
import { useState } from "react";
import { Clipboard, Coins, ForSaleSign } from "@/components/street/props";
import { Button, Choices } from "@/components/ui";
import { submitListing } from "@/lib/contracts";
import { hashDossier } from "@/lib/dossierHash";
import { formatEUR } from "@/lib/format";
import { storyPerson } from "@/lib/people";
import {
  SELLER_PRICES,
  SELLER_STEPS,
  deriveSellerStage,
  runStoryAction,
  sellerStepIndex,
  type SellerStage,
  type StoryHome,
} from "@/lib/stories";
import { SkipButton, StoriesAreOff, StoryFrame, StoryLoading, type StoryStep } from "./StoryFrame";
import { StoryEnd } from "./StoryEnd";
import { useStory, type Story } from "./useStory";

const HENK = storyPerson("seller");
const TABLE = { src: "/brand/illustrations/governance-table.png", width: 1898, height: 1428 };

/** Henk's house and what similar houses nearby rent for each month. */
const HOUSE_TITLE = "Terraced house — Dordrecht";
const MARKET_RENT_EUR = 1_150;

/** Stand-ins for the two reports a real owner would add. */
async function examplePapers(): Promise<string> {
  const { dossierHash } = await hashDossier([
    new File(["Example valuation report for the demo"], "valuation.txt"),
    new File(["Example building inspection for the demo"], "inspection.txt"),
  ]);
  return dossierHash;
}

export function SellerStory() {
  const story = useStory(HENK.accountIndex);
  const [price, setPrice] = useState<number>(SELLER_PRICES[1]);

  if (story.mode === "live") return <StoriesAreOff />;
  if (!story.state) return <StoryLoading person={HENK} steps={SELLER_STEPS} story={story} />;

  const { address, home, index } = story.state.homes.seller;
  const stage = deriveSellerStage(home);

  if (stage === "offer") {
    const offer = async () =>
      submitListing(address, price, MARKET_RENT_EUR, await examplePapers(), index, HOUSE_TITLE);
    return (
      <StoryFrame
        person={HENK}
        steps={SELLER_STEPS}
        story={story}
        at={{
          id: stage,
          step: 0,
          title: "You're Henk, and you're moving",
          body: (
            <p>
              You could sell your terraced house to whoever pays most. You&apos;d rather see a family
              in it who can afford to stay, so you offer it to the fund.
            </p>
          ),
          scene: { drawing: <ForSaleSign /> },
          actions: (
            <div className="space-y-6">
              <Choices
                legend="What would you like for it?"
                name="price"
                value={price}
                onChange={setPrice}
                options={SELLER_PRICES.map((euros) => ({ value: euros, label: formatEUR(euros) }))}
              />
              <Button loading={story.busy} onClick={() => void story.act(offer)}>
                Offer my house
              </Button>
            </div>
          ),
          goodToKnow:
            "A real owner adds a valuation and a building inspection. The papers stay with you. The fund keeps a digital fingerprint of them, so anyone can check later that nothing was swapped.",
        }}
      />
    );
  }

  if (!home) throw new Error(`Seller story is at "${stage}" without a home`);
  if (stage === "sold") {
    return (
      <StoryEnd person={HENK} steps={SELLER_STEPS} title={`Sold, for ${formatEUR(home.askEur)}`}>
        <p>
          The members own your old house together now, with a cap on the rent for whoever moves in.
        </p>
        <p>
          With a real house, a notary would sign it over and a bank would make the payment. This
          prototype doesn&apos;t do that part.
        </p>
        {home.proposalId === null ? null : (
          <p>
            <Link href={`/fund/${home.proposalId}`} className="font-bold text-text-1 underline underline-offset-4">
              See your house at the fund
            </Link>
          </p>
        )}
      </StoryEnd>
    );
  }
  return (
    <StoryFrame
      person={HENK}
      steps={SELLER_STEPS}
      story={story}
      at={{ id: stage, step: sellerStepIndex(stage), ...stepFor(stage, home, story) }}
    />
  );
}

function stepFor(
  stage: Exclude<SellerStage, "offer" | "sold">,
  home: StoryHome,
  story: Story
): Omit<StoryStep, "id" | "step"> {
  switch (stage) {
    case "check":
      return {
        title: "Samir comes to have a look",
        body: (
          <p>
            Samir is on the housing council. The council looks at three things: is the house in good
            shape, is {formatEUR(home.askEur)} a fair price, and does the area need affordable homes?
          </p>
        ),
        scene: { drawing: <Clipboard /> },
        actions: (
          <SkipButton
            story={story}
            onSkip={() => runStoryAction("seller_check")}
            why="In real life this takes a visit and some reading. Here Samir says yes."
          >
            Skip to the advice
          </SkipButton>
        ),
        goodToKnow: (
          <>
            One no from the council is enough to stop a purchase. Curious how that works?{" "}
            <Link href="/demo/council" className="underline underline-offset-4">
              Step into Samir&apos;s shoes
            </Link>
            .
          </>
        ),
      };
    case "turned_down":
      return {
        title: "The council said no",
        body: <p>The fund won&apos;t buy the house as it is. You could fix what&apos;s wrong and offer it again.</p>,
        scene: { drawing: <Clipboard /> },
        actions: (
          <Button loading={story.busy} onClick={() => void story.restart()}>
            Start over
          </Button>
        ),
      };
    case "vote":
      return {
        title: "Now the members decide",
        body: (
          <p>
            The advice was positive. Everyone with money in the fund can vote on your house now, one
            vote each. A cap on the rent is part of what they vote on.
          </p>
        ),
        scene: TABLE,
        crowd: true,
        actions: (
          <SkipButton
            story={story}
            onSkip={() => runStoryAction("seller_vote")}
            why="Normally everyone gets time to vote. Here two members say yes."
          >
            Skip to the result
          </SkipButton>
        ),
      };
    case "voted_down":
      return {
        title: "The members said no",
        body: <p>The fund won&apos;t buy your house. It&apos;s still yours, and you can sell it to someone else.</p>,
        scene: TABLE,
        crowd: true,
        actions: (
          <Button loading={story.busy} onClick={() => void story.restart()}>
            Start over
          </Button>
        ),
      };
    case "buy":
      return home.affordable
        ? {
            title: "The members said yes",
            body: (
              <p>
                The pot holds enough money for your house. All that&apos;s left is the sale itself, at
                the price you asked: {formatEUR(home.askEur)}.
              </p>
            ),
            scene: { drawing: <Coins /> },
            actions: (
              <Button loading={story.busy} onClick={() => void story.act(() => runStoryAction("seller_buy"))}>
                Sell my house
              </Button>
            ),
            goodToKnow:
              "If several homes are approved at once, the one with the best advice from the council is bought first.",
          }
        : {
            title: "Yes, but not yet",
            body: (
              <p>
                The members want your house, but the pot doesn&apos;t hold enough free money for it
                right now. You wait until more people join, or sell to someone else.
              </p>
            ),
            scene: { drawing: <Coins /> },
            actions: (
              <SkipButton
                story={story}
                onSkip={story.restart}
                why="In this demo other homes were bought first. Starting over fills the pot again."
              >
                Start over
              </SkipButton>
            ),
          };
  }
}
