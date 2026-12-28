"use client";

import Link from "next/link";
import { useState } from "react";
import { Clipboard } from "@/components/street/props";
import { Button, Choices } from "@/components/ui";
import { councilReview } from "@/lib/contracts";
import { formatEUR } from "@/lib/format";
import { splitTitle } from "@/lib/homes";
import { storyPerson } from "@/lib/people";
import {
  COUNCIL_QUESTIONS,
  COUNCIL_STEPS,
  councilScore,
  deriveCouncilStage,
  runStoryAction,
  type CouncilAnswer,
} from "@/lib/stories";
import { StoriesAreOff, StoryFrame, StoryLoading } from "./StoryFrame";
import { StoryEnd } from "./StoryEnd";
import { useStory } from "./useStory";

const SAMIR = storyPerson("council");
const HOUSE = { src: "/brand/illustrations/house.png", width: 999, height: 963 };

/** What Samir finds on the visit. An example, like the house itself. */
const FINDINGS = [
  "The roof is ten years old and dry inside.",
  "The windows are single glass, so it's cold in winter.",
  "Similar houses in the street sold for a little more last year.",
  "The primary school is losing pupils because families move away.",
];

const ANSWERS: ReadonlyArray<{ value: CouncilAnswer; label: string }> = [
  { value: "yes", label: "Yes" },
  { value: "unsure", label: "Not sure" },
  { value: "no", label: "No" },
];

export function CouncilStory() {
  const story = useStory(SAMIR.accountIndex);
  const [looked, setLooked] = useState(false);
  const [answers, setAnswers] = useState<Partial<Record<string, CouncilAnswer>>>({});

  if (story.mode === "live") return <StoriesAreOff />;
  if (!story.state) return <StoryLoading person={SAMIR} steps={COUNCIL_STEPS} story={story} />;

  const { address, index, home } = story.state.homes.council;
  const stage = deriveCouncilStage(home);
  const { name, place } = splitTitle(home.title);

  if (stage === "turned_down") {
    return (
      <StoryEnd person={SAMIR} steps={COUNCIL_STEPS} title="You turned it down">
        <p>
          One no from the council is enough: the members don&apos;t get to vote on this house. The
          owner can repair it, change the price and offer it again.
        </p>
      </StoryEnd>
    );
  }
  if (stage === "handed_over") {
    return (
      <StoryEnd person={SAMIR} steps={COUNCIL_STEPS} title="It's up to the members now">
        <p>
          You said yes, so everyone with money in the fund can vote on the house. If they agree, the
          fund buys it with a cap on the rent.
        </p>
        <p>
          The council advises and can say no. It can&apos;t spend the members&apos; money on its own.
        </p>
        {home.proposalId === null ? null : (
          <p>
            <Link href={`/fund/${home.proposalId}`} className="font-bold text-text-1 underline underline-offset-4">
              See the vote
            </Link>
          </p>
        )}
      </StoryEnd>
    );
  }

  const openVote = () => runStoryAction("council_open_vote");
  if (stage === "approved") {
    return (
      <StoryFrame
        person={SAMIR}
        steps={COUNCIL_STEPS}
        story={story}
        at={{
          id: stage,
          step: 1,
          title: "You approved this house",
          body: <p>The members can&apos;t vote on it until someone puts it on the list.</p>,
          scene: { drawing: <Clipboard /> },
          actions: (
            <Button loading={story.busy} onClick={() => void story.act(openVote)}>
              Hand it to the members
            </Button>
          ),
        }}
      />
    );
  }

  if (!looked) {
    return (
      <StoryFrame
        person={SAMIR}
        steps={COUNCIL_STEPS}
        story={story}
        at={{
          id: "look",
          step: 0,
          title: "You're Samir, and you're visiting a house",
          body: (
            <>
              <p>
                You&apos;re on the housing council. An owner offers the fund a {name.toLowerCase()}
                {place ? ` in ${place}` : ""} for {formatEUR(home.askEur)}. You go and see it.
              </p>
              <ul className="list-disc space-y-1 pl-5">
                {FINDINGS.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </>
          ),
          scene: HOUSE,
          actions: <Button onClick={() => setLooked(true)}>Write my advice</Button>,
        }}
      />
    );
  }

  const given = COUNCIL_QUESTIONS.map((q) => answers[q.key]).filter((a) => a !== undefined);
  const complete = given.length === COUNCIL_QUESTIONS.length;
  return (
    <StoryFrame
      person={SAMIR}
      steps={COUNCIL_STEPS}
      story={story}
      at={{
        id: "advise",
        step: 1,
        title: "What do you tell the members?",
        body: <p>There&apos;s no right answer. Two people can look at the same house and disagree.</p>,
        scene: { drawing: <Clipboard /> },
        actions: (
          <div className="space-y-6">
            {COUNCIL_QUESTIONS.map((q) => (
              <Choices
                key={q.key}
                legend={q.question}
                name={q.key}
                options={ANSWERS}
                value={answers[q.key] ?? null}
                onChange={(value) => setAnswers((prev) => ({ ...prev, [q.key]: value }))}
              />
            ))}
            <div className="flex flex-wrap gap-3">
              <Button
                loading={story.busy}
                disabled={!complete}
                onClick={() =>
                  void story.act(async () => {
                    await councilReview(address, home.listingId, "approve", councilScore(given), index);
                    await openVote();
                  })
                }
              >
                Approve it
              </Button>
              <Button
                variant="secondary"
                disabled={story.busy || !complete}
                onClick={() =>
                  void story.act(() => councilReview(address, home.listingId, "reject", undefined, index))
                }
              >
                Turn it down
              </Button>
            </div>
            {complete ? null : <p className="text-[0.9375rem] text-text-2">Answer all three questions first.</p>}
          </div>
        ),
        goodToKnow:
          "Your answers matter after the vote too. When several homes are approved, the fund buys the one with the best advice first.",
      }}
    />
  );
}
