"use client";

import { useState } from "react";
import { Keys } from "@/components/street/props";
import { Alert, Button } from "@/components/ui";
import {
  DAYS_IN_MONTH,
  OVERBURDEN_DAYS,
  OVERBURDEN_SOURCE,
  isOverburdened,
  yearsInLife,
} from "@/lib/everyday";
import { storyPerson } from "@/lib/people";
import { SEEKER_STEPS, runStoryAction } from "@/lib/stories";
import { Choices, StoriesAreOff, StoryFrame, StoryLoading, type StoryStep } from "./StoryFrame";
import { StoryEnd } from "./StoryEnd";
import { useStory } from "./useStory";

const AMIRA = storyPerson("home-seeker");
const HOUSE = { src: "/brand/illustrations/house.png", width: 999, height: 963 };
const STREET = { src: "/brand/illustrations/propose-housing.png", width: 1640, height: 1208 };

/** The rent cap on the fund's homes lasts this long (see the simulation seed). */
const PROMISE_YEARS = 20;

type Priority = "nearby" | "crowded" | "waiting" | "local";

const PRIORITIES: ReadonlyArray<{ value: Priority; label: string; detail: string; tradeOff: string }> = [
  {
    value: "crowded",
    label: "Families living too small",
    detail: "Like you",
    tradeOff: "That helps families like yours. A single person who has waited for years goes further down the list.",
  },
  {
    value: "nearby",
    label: "People who work nearby",
    detail: "Nurses, teachers, bus drivers",
    tradeOff: "That keeps the hospital and the school staffed. People who can't work fall behind.",
  },
  {
    value: "waiting",
    label: "Whoever waited longest",
    detail: "First come, first served",
    tradeOff: "That's easy to understand and hard to cheat. It takes no notice of who needs a home most.",
  },
  {
    value: "local",
    label: "People from the area",
    detail: "Those who already live here",
    tradeOff: "That keeps neighbours together. It also makes it harder for anyone new to get in.",
  },
];

/** A month as thirty squares: the ones worked for the rent are coloured. */
function MonthOfWork({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  return (
    <div>
      <label htmlFor="rent-days" className="block font-bold text-text-1">
        How many days a month do you work for your rent?
      </label>
      <div aria-hidden="true" className="mt-4 grid max-w-[22rem] grid-cols-10 gap-1.5">
        {Array.from({ length: DAYS_IN_MONTH }, (_, i) => (
          <span
            key={i}
            className={`aspect-square rounded-[4px] border-2 border-text-1 transition-colors ${
              i < days ? (isOverburdened(days) ? "bg-fs-magenta" : "bg-fs-teal") : "bg-white"
            }`}
          />
        ))}
      </div>
      <input
        id="rent-days"
        type="range"
        min={4}
        max={24}
        value={days}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={`${days} days`}
        className="range-teal mt-3 max-w-[22rem]"
      />
      <p className="mt-2 text-[1.0625rem] leading-relaxed text-text-2" aria-live="polite">
        <strong className="text-text-1">{days} days for the rent,</strong> {DAYS_IN_MONTH - days} for
        everything else.{" "}
        {isOverburdened(days) ? (
          <>
            The EU&apos;s statistics office says housing costs weigh too heavily above{" "}
            {OVERBURDEN_DAYS} days.{" "}
            <a href={OVERBURDEN_SOURCE} className="underline underline-offset-4">
              How they count it
            </a>
          </>
        ) : (
          "That leaves some room for school trips and a broken washing machine."
        )}
      </p>
    </div>
  );
}

export function SeekerStory() {
  const story = useStory(AMIRA.accountIndex);
  const [step, setStep] = useState(0);
  const [days, setDays] = useState(15);
  const [refused, setRefused] = useState(false);
  const [first, setFirst] = useState<Priority | null>(null);

  if (story.mode === "live") return <StoriesAreOff />;
  if (!story.state) return <StoryLoading person={AMIRA} steps={SEEKER_STEPS} story={story} />;

  if (step >= SEEKER_STEPS.length) {
    return (
      <StoryEnd person={AMIRA} steps={SEEKER_STEPS} title="A home you can plan a life around">
        <p>
          You pay rent for a home, not for somebody&apos;s profit. The rent is capped, and it goes to
          the people who bought the home together.
        </p>
        <p>
          This prototype shows the money side and the rent cap. Rental contracts, repairs and who gets
          a home still have to be worked out with the first real project, so you can&apos;t sign up for
          a home here.
        </p>
      </StoryEnd>
    );
  }

  const next = (label: string) => <Button onClick={() => setStep((s) => s + 1)}>{label}</Button>;

  const tryHigherRent = () =>
    story.act(async () => {
      const result = await runStoryAction("try_higher_rent");
      if (!result.refused) throw new Error("The rent check let a higher rent through. That's a bug.");
      setRefused(true);
    });

  const steps: ReadonlyArray<Omit<StoryStep, "id" | "step">> = [
    {
      title: "You're Amira, and your home is too small",
      body: <p>You live with your two children in a flat with one bedroom. Anything bigger costs more.</p>,
      scene: STREET,
      actions: (
        <div className="space-y-6">
          <MonthOfWork days={days} onChange={setDays} />
          {next("Show me a home")}
        </div>
      ),
    },
    {
      title: "A family home in Utrecht",
      body: (
        <p>
          It&apos;s small, but everyone gets their own bed, and the primary school is around the
          corner. The members of the fund bought it together. You&apos;d rent it, and you wouldn&apos;t
          need savings or shares to live there.
        </p>
      ),
      scene: HOUSE,
      actions: next("What about the rent?"),
      goodToKnow: "This home is an example. No real home is on offer in this demo.",
    },
    {
      title: "The rent has a ceiling",
      body: refused ? (
        <p>
          The ceiling was agreed when the members voted, and it holds for {PROMISE_YEARS} years. That&apos;s{" "}
          {yearsInLife(PROMISE_YEARS)}.
        </p>
      ) : (
        <p>
          When the members voted to buy this home, they also agreed on the highest rent. It holds for{" "}
          {PROMISE_YEARS} years, {yearsInLife(PROMISE_YEARS)}. What if someone asks for more anyway?
        </p>
      ),
      scene: { drawing: <Keys /> },
      actions: refused ? (
        <div className="space-y-6">
          <Alert tone="success" title="Refused">
            The fund&apos;s books don&apos;t accept a rent above the ceiling, whoever fills it in.
          </Alert>
          {next("Good. Who gets the home?")}
        </div>
      ) : (
        <Button loading={story.busy} onClick={() => void tryHigherRent()}>
          Ask for more rent
        </Button>
      ),
      goodToKnow: "A ceiling isn't a guarantee that the rent suits everyone. What people can pay differs.",
    },
    {
      title: "Many people want this home",
      body: <p>There&apos;s one home and a long list. Who would you give it to first?</p>,
      scene: STREET,
      actions: (
        <div className="space-y-6">
          <Choices legend="First in line" name="priority" options={PRIORITIES} value={first} onChange={setFirst} />
          {first ? (
            <>
              <p className="text-[1.0625rem] leading-relaxed text-text-1" aria-live="polite">
                {PRIORITIES.find((p) => p.value === first)?.tradeOff}
              </p>
              {next("Finish the story")}
            </>
          ) : null}
        </div>
      ),
      goodToKnow:
        "This isn't decided yet. It's something residents, members and the city have to agree on. We don't save your answer.",
    },
  ];

  return (
    <StoryFrame person={AMIRA} steps={SEEKER_STEPS} story={story} at={{ id: String(step), step, ...steps[step] }} />
  );
}
