"use client";

import { useState } from "react";
import { Button, Choices } from "@/components/ui";
import { succeeded, type Action } from "@/hooks/useAction";
import type { AztecAccount } from "@/hooks/useAztecWallet";
import { councilReview } from "@/lib/contracts";
import type { Home } from "@/lib/homes";
import { COUNCIL_QUESTIONS, councilScore, type CouncilAnswer } from "@/lib/stories";

const ANSWERS: ReadonlyArray<{ value: CouncilAnswer; label: string }> = [
  { value: "yes", label: "Yes" },
  { value: "unsure", label: "Not sure" },
  { value: "no", label: "No" },
];

/** The housing council's form for one offered home. */
export function CouncilAdvice({ home, me, action }: { home: Home; me: AztecAccount; action: Action }) {
  const [answers, setAnswers] = useState<Partial<Record<string, CouncilAnswer>>>({});
  const listing = home.listing;
  if (!listing) throw new Error(`${home.key} has no offer to advise on`);
  const given = COUNCIL_QUESTIONS.map((q) => answers[q.key]).filter((a) => a !== undefined);
  const complete = given.length === COUNCIL_QUESTIONS.length;

  return (
    <details className="mt-4">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold underline underline-offset-4">
        Give your advice
      </summary>
      <div className="mt-3 max-w-[34rem] space-y-6 pb-2">
        {COUNCIL_QUESTIONS.map((q) => (
          <Choices
            key={q.key}
            legend={q.question}
            name={`${home.key}-${q.key}`}
            options={ANSWERS}
            value={answers[q.key] ?? null}
            onChange={(value) => setAnswers((prev) => ({ ...prev, [q.key]: value }))}
          />
        ))}
        <div className="flex flex-wrap gap-3">
          <Button
            loading={action.busy === `approve-${home.key}`}
            disabled={!complete || action.busy !== null}
            onClick={() =>
              void action.run(`approve-${home.key}`, async () => {
                succeeded(await councilReview(me.address, listing.id, "approve", councilScore(given), me.index));
                return `You approved ${home.name}. The members can vote on it once someone opens the vote.`;
              })
            }
          >
            Approve it
          </Button>
          <Button
            variant="secondary"
            loading={action.busy === `reject-${home.key}`}
            disabled={!complete || action.busy !== null}
            onClick={() =>
              void action.run(`reject-${home.key}`, async () => {
                succeeded(await councilReview(me.address, listing.id, "reject", undefined, me.index));
                return `You turned down ${home.name}.`;
              })
            }
          >
            Turn it down
          </Button>
        </div>
        {complete ? null : <p className="text-[0.9375rem] text-text-2">Answer all three questions first.</p>}
      </div>
    </details>
  );
}
