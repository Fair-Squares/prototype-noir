"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { StreetProgress } from "@/components/street/StreetProgress";
import { Alert, NoticeBar } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { yearsInLife } from "@/lib/everyday";
import { exampleProjectFor, type ExampleProject } from "@/lib/exampleProject";
import { formatEUR } from "@/lib/format";
import { rentYears, type Home, type HomeStage } from "@/lib/homes";
import { VoteBox } from "./VoteBox";
import { useHomes } from "./useHomes";

const STEPS = ["Offered", "Checked", "Vote", "Bought"] as const;

const STEP_OF: Partial<Record<HomeStage, number>> = {
  voting: 2,
  counting: 2,
  voted_down: 2,
  waiting: 3,
  owned: STEPS.length,
};

const PAYER_COLOURS = ["bg-ink-200", "bg-fs-mint", "bg-white", "bg-fs-teal"];

function WhoPays({ project }: { project: ExampleProject }) {
  return (
    <section>
      <h2>Who pays for it</h2>
      <div aria-hidden="true" className="mt-4 flex h-12 overflow-hidden rounded-lg border-[3px] border-text-1">
        {project.payers.map((payer, i) => (
          <span
            key={payer.who}
            style={{ flexGrow: payer.parts }}
            className={`${PAYER_COLOURS[i]} ${i > 0 ? "border-l-[3px] border-text-1" : ""}`}
          />
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {project.payers.map((payer, i) => (
          <li key={payer.who} className="flex gap-3">
            <span aria-hidden="true" className={`mt-1.5 h-4 w-4 shrink-0 rounded border-2 border-text-1 ${PAYER_COLOURS[i]}`} />
            <span className="text-text-2">
              <strong className="text-text-1">{payer.who}</strong> {payer.why}.
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RentCap({ home }: { home: Home }) {
  const years = home.proposal ? rentYears(home.proposal) : null;
  return (
    <section>
      <h2>What happens to the rent</h2>
      <p className="mt-3 text-text-2">
        {years === null
          ? "No ceiling on the rent has been agreed for this home. Members can take that into account when they vote."
          : `There's a ceiling on the rent, and it's part of the vote. It holds for ${years} years, ${yearsInLife(years)}. The fund's books refuse a higher rent, whoever fills it in.`}
      </p>
    </section>
  );
}

export function HomeDetail({ id }: { id: number }) {
  const { data, error, reload } = useHomes();
  const action = useAction(reload);

  if (error) {
    return (
      <Alert tone="danger" title="This home didn't load">
        {error} Reload the page to try again.
      </Alert>
    );
  }
  if (!data) return <p className="text-text-2">Loading this home…</p>;

  const home = data.homes.find((h) => h.proposal?.id === id);
  if (!home?.proposal) notFound();
  const step = STEP_OF[home.stage];
  if (step === undefined) throw new Error(`${home.key} has a vote but is at "${home.stage}"`);
  const project = exampleProjectFor(home.proposal);
  const bought = home.stage === "owned";

  return (
    <>
      <Link href="/fund" className="inline-flex min-h-11 items-center text-text-2 underline underline-offset-4 hover:text-text-1">
        All homes
      </Link>
      <div className="mt-4 gap-16 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          <h1>{home.name}</h1>
          {home.place ? <p className="mt-2 text-[1.25rem] text-text-2">{home.place}</p> : null}
          {home.description ? (
            <p className="mt-6 max-w-[40rem] text-[1.1875rem] leading-relaxed">{home.description}</p>
          ) : null}
          <div className="mt-8">
            <StreetProgress steps={STEPS} current={step} />
          </div>
        </div>

        <aside id="vote" className="mt-10 self-start rounded-2xl bg-fs-mint p-6 sm:p-8 lg:sticky lg:top-24 lg:row-span-2 lg:mt-0">
          <div className="space-y-4">
            <VoteBox home={home} me={data.me} action={action} />
          </div>
        </aside>

        <div className="mt-12 max-w-[40rem] space-y-10">
          <section>
            <h2>What it costs</h2>
            <p className="mt-3 text-text-2">
              {bought ? "The fund paid " : "The fund would pay "}
              <strong className="text-text-1">{formatEUR(home.priceEur)}</strong>
              {project ? " of the total. " : ". "}
              {bought ? "The members voted on that amount." : "The members vote on that amount, so it can't go up afterwards."}
            </p>
          </section>
          <RentCap home={home} />
          {project ? (
            <>
              <section>
                <h2>Who would live there</h2>
                <p className="mt-3 text-text-2">{project.forWhom}</p>
              </section>
              <WhoPays project={project} />
              <section>
                <h2>What still has to happen</h2>
                <p className="mt-3 text-text-2">{project.stillToCome}</p>
              </section>
            </>
          ) : null}
          <p className="border-l-[3px] border-fs-teal pl-4 text-text-2">
            This home and its numbers are made up for the demo.
          </p>
        </div>
      </div>
      <NoticeBar action={action} />
    </>
  );
}
