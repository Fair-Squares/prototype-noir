"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { StreetProgress } from "@/components/street/StreetProgress";
import { Alert, Button } from "@/components/ui";
import type { Drawing, StoryPerson } from "@/lib/people";
import type { Story } from "./useStory";

/** What stands beside the person: a brand illustration or a small drawing. */
export type SceneProp = Drawing | { drawing: ReactNode };

export interface StoryStep {
  /** Changes whenever the story moves on; focus then goes to the new title. */
  id: string;
  /** Zero-based step along the street. */
  step: number;
  title: string;
  body: ReactNode;
  scene: SceneProp;
  /** The illustration already shows people, so the main character steps out. */
  crowd?: boolean;
  actions: ReactNode;
  /** One honest limit or reassurance that belongs to this moment. */
  goodToKnow?: ReactNode;
}

function Scene({ person, scene, crowd }: { person: StoryPerson; scene: SceneProp; crowd?: boolean }) {
  return (
    <div className="flex h-full items-end justify-center gap-[6%] px-[6%]" aria-hidden="true">
      {crowd ? null : (
        <Image
          src={person.figure.src}
          alt=""
          width={person.figure.width}
          height={person.figure.height}
          priority
          sizes="(min-width: 1024px) 320px, 40vw"
          className="block h-[82%] w-auto shrink-0 lg:h-[21rem]"
        />
      )}
      {"src" in scene ? (
        <Image
          src={scene.src}
          alt=""
          width={scene.width}
          height={scene.height}
          sizes="(min-width: 1024px) 480px, 60vw"
          className={`block min-w-0 object-contain object-bottom ${crowd ? "max-h-[88%] w-auto lg:max-h-[24rem]" : "max-h-[78%] w-auto shrink lg:max-h-[17rem]"}`}
        />
      ) : (
        <div className="mb-[5%] w-[34%] max-w-[13rem] shrink">{scene.drawing}</div>
      )}
    </div>
  );
}

/** Starting over wipes all four stories, so it asks first. */
function StartOver({ story }: { story: Story }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="min-h-11 text-[0.9375rem] text-text-2 underline underline-offset-4 hover:text-text-1"
      >
        Start over
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem]">
      <p>Start all four stories again?</p>
      <button
        type="button"
        autoFocus
        disabled={story.busy}
        onClick={() => void story.restart().then(() => setAsking(false))}
        className="min-h-11 font-bold underline underline-offset-4"
      >
        Yes, start over
      </button>
      <button type="button" onClick={() => setAsking(false)} className="min-h-11 underline underline-offset-4">
        No, keep going
      </button>
    </div>
  );
}

/**
 * One step of a story: the drawing on one side, one thing to read and one
 * thing to do on the other.
 */
export function StoryFrame({
  person,
  steps,
  story,
  at,
}: {
  person: StoryPerson;
  steps: readonly string[];
  story: Story;
  at: StoryStep;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const previous = useRef(at.id);
  useEffect(() => {
    if (previous.current === at.id) return;
    previous.current = at.id;
    window.scrollTo({ top: 0 });
    title.current?.focus({ preventScroll: true });
  }, [at.id]);

  return (
    <div className="lg:grid lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-2">
      <div className="band-mint relative h-[13.5rem] sm:h-[17rem] lg:h-auto">
        <div className="absolute inset-x-0 bottom-6 top-0 border-b-[3px] border-text-1 lg:bottom-[14%]">
          <Scene person={person} scene={at.scene} crowd={at.crowd} />
        </div>
      </div>

      <div className="flex flex-col px-5 py-8 sm:px-8 lg:px-14 lg:py-12">
        <StreetProgress steps={steps} current={at.step} />
        <div className="my-auto max-w-[34rem] py-8 lg:py-10">
          <h1 ref={title} tabIndex={-1} className="text-[clamp(1.875rem,3.6vw,2.75rem)] outline-none">
            {at.title}
          </h1>
          <div className="mt-5 space-y-4 text-[1.125rem] leading-relaxed text-text-2">{at.body}</div>
          <div className="mt-7">{at.actions}</div>
          <div aria-live="polite">
            {story.error ? (
              <Alert tone="danger" title="That didn't work" className="mt-5">
                {story.error}
              </Alert>
            ) : null}
          </div>
          {at.goodToKnow ? (
            <p className="mt-8 border-l-[3px] border-fs-teal pl-4 text-[1rem] leading-relaxed text-text-2">
              {at.goodToKnow}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 border-t border-border pt-3">
          <Link href="/" className="inline-flex min-h-11 items-center text-[0.9375rem] text-text-2 underline underline-offset-4 hover:text-text-1">
            Back to the street
          </Link>
          <StartOver story={story} />
        </div>
      </div>
    </div>
  );
}

/** Marks a button that plays someone else's part or skips the wait. */
export function SkipButton({ story, onSkip, children, why }: { story: Story; onSkip: () => Promise<unknown>; children: ReactNode; why: string }) {
  return (
    <div>
      <Button loading={story.busy} onClick={() => void story.act(onSkip)}>
        {children}
      </Button>
      <p className="mt-3 text-[0.9375rem] text-text-2">{why}</p>
    </div>
  );
}

/** A small set of answers, shown as large targets. */
export function Choices<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: ReactNode;
  name: string;
  options: ReadonlyArray<{ value: T; label: string; detail?: string }>;
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-3 font-bold text-text-1">{legend}</legend>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-12 flex-1 cursor-pointer flex-col justify-center rounded-xl border-2 px-4 py-2.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-700 ${value === o.value ? "border-teal-700 bg-fs-mint" : "border-ink-200 bg-card hover:border-ink-400"}`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            <span className="font-bold leading-snug text-text-1">{o.label}</span>
            {o.detail ? <span className="text-[0.9375rem] leading-snug text-text-2">{o.detail}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Shown until the story knows where the visitor left off. It already says what
 *  the story is about, so it also serves readers that never run the page. */
export function StoryLoading({
  person,
  steps,
  story,
}: {
  person: StoryPerson;
  steps: readonly string[];
  story: Story;
}) {
  return (
    <div className="lg:grid lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-2" aria-busy={!story.error}>
      <div className="band-mint relative h-[13.5rem] sm:h-[17rem] lg:h-auto">
        <div className="absolute inset-x-0 bottom-6 top-0 border-b-[3px] border-text-1 lg:bottom-[14%]" />
      </div>
      <div className="flex flex-col px-5 py-8 sm:px-8 lg:px-14 lg:py-12">
        <StreetProgress steps={steps} current={0} />
        <div className="my-auto max-w-[34rem] py-8 lg:py-10">
          <h1 className="text-[clamp(1.875rem,3.6vw,2.75rem)]">{person.says}</h1>
          <p className="mt-5 text-[1.125rem] leading-relaxed text-text-2">
            {person.name}&apos;s story. {person.story}
          </p>
          {story.error ? (
            <Alert tone="danger" title="The story didn't load" className="mt-5">
              {story.error} Reload the page to try again.
            </Alert>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** On a real network nobody can skip ahead, so the stories step aside. */
export function StoriesAreOff() {
  return (
    <div className="mx-auto max-w-[42rem] px-5 py-16 sm:px-8">
      <h1>The stories only run with made-up data</h1>
      <p className="mt-5 text-[1.125rem] text-text-2">
        This version is connected to a test network. Votes there take as long as they take, and
        nobody can skip ahead. You can do the same things yourself, at their own pace.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button href="/fund">See the homes</Button>
        <Button href="/portfolio" variant="secondary">
          Go to my share
        </Button>
      </div>
    </div>
  );
}
