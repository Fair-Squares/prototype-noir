"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { WhoAreYou } from "@/components/person/WhoAreYou";
import { Alert, Button, NoticeBar } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { formatCount, formatDateTime, formatEUR } from "@/lib/format";
import { DEMO_ACCOUNT_INDEX } from "@/lib/demoJourney";
import { homeTitle, proposalStage } from "@/lib/homes";
import { useSessionActivity } from "@/lib/sessionActivity";
import { Collect } from "./Collect";
import { Points } from "./Points";
import { PutIn } from "./PutIn";
import { TakeOut } from "./TakeOut";
import { useMyShare, type MyShare } from "./useMyShare";

function Position({ share }: { share: MyShare }) {
  const { account, portfolio, profile, proposals } = share;
  const { depositedAmount: putIn, balance: shares, shareValueEur } = portfolio;

  if (putIn <= 0 && shares <= 0) {
    return (
      <div className="max-w-[42rem]">
        <h2 className="text-[clamp(1.5rem,3.4vw,2.25rem)]">You don&apos;t have anything in the fund yet</h2>
        <p className="mt-4 text-[1.125rem] text-text-2">
          {profile.isInvestor
            ? "Put something in below, and you can vote on the next home."
            : "Become a member first. It takes one check, and then you can put money in and vote."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {profile.isInvestor ? null : <Button href="/kyc">Become a member</Button>}
          {account.index === DEMO_ACCOUNT_INDEX ? (
            <Button href="/demo/saver" variant="secondary">
              Follow Sofie&apos;s story instead
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const owned = proposals.filter((p) => proposalStage(p) === "owned");
  return (
    <div className="max-w-[42rem]">
      <h2 className="text-[clamp(1.5rem,3.4vw,2.25rem)]">
        {putIn > 0 ? `You put ${formatEUR(putIn)} into the fund` : `You hold ${formatCount(shares)} shares`}
      </h2>
      <p className="mt-4 text-[1.125rem] leading-relaxed text-text-2">
        {shares > 0 ? (
          <>
            {putIn > 0 ? `You hold ${formatCount(shares)} shares. ` : ""}
            {shareValueEur == null ? "" : `They cost ${formatEUR(shareValueEur)} when the fund bought its homes. `}
            A share is a stake in the whole fund, not in one house.
          </>
        ) : (
          "You don't hold shares yet. You get them when the fund uses your money to buy a home."
        )}
      </p>
      {shares > 0 && owned.length > 0 ? (
        <p className="mt-3 text-[1.125rem] leading-relaxed text-text-2">
          Homes the members own together:{" "}
          {owned.map((p, i) => (
            <span key={p.id}>
              {i > 0 ? ", " : ""}
              <Link href={`/fund/${p.id}`} className="text-text-1 underline underline-offset-4">
                {homeTitle(p).name}
              </Link>
            </span>
          ))}
          .
        </p>
      ) : null}
    </div>
  );
}

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id}>
      <h2 className="mb-4">{title}</h2>
      {children}
    </section>
  );
}

function Fold({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <details id={id} className="border-t border-border-strong last:border-b">
      <summary className="flex min-h-14 cursor-pointer items-center gap-3 font-bold marker:content-none">
        {title}
        <svg viewBox="0 0 12 8" className="ml-auto h-2 w-3" aria-hidden="true">
          <path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="pb-7 pt-1">{children}</div>
    </details>
  );
}

function History({ address }: { address: string }) {
  const entries = useSessionActivity(address);
  return (
    <>
      <p className="max-w-[40rem] text-text-2">
        Only this browser remembers what you did, and only until you close it. The fund keeps no list of
        what each member does.
      </p>
      {entries.length > 0 ? (
        <ul className="mt-4 max-w-[40rem]">
          {entries.map((entry) => (
            <li key={entry.ts} className="flex flex-wrap justify-between gap-x-6 border-t border-border py-2.5">
              <span>{entry.label}</span>
              <span className="text-text-2">{formatDateTime(new Date(entry.ts))}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

export function MyShareView() {
  const { account, data, error, reload } = useMyShare();
  const action = useAction(reload);

  if (!account) {
    return (
      <WhoAreYou title="Whose share do you want to see?">
        Everyone here is made up. In the real fund, only you would see your own.
      </WhoAreYou>
    );
  }
  if (error) {
    return (
      <Alert tone="danger" title="Your share didn't load">
        {error} Reload the page to try again.
      </Alert>
    );
  }
  if (!data) return <p className="text-text-2">Loading your share…</p>;

  // Remounting per person clears half-typed amounts and open questions.
  return (
    <div key={account.address} className="space-y-14">
      <Position share={data} />
      <Part id="collect" title="Ready for you">
        <Collect share={data} action={action} />
      </Part>
      <Part id="put-in" title="Put money in">
        <PutIn share={data} action={action} />
      </Part>
      <div>
        <Fold id="take-out" title="Take money out">
          <TakeOut share={data} action={action} />
        </Fold>
        <Fold id="points" title="Points for taking part">
          <Points share={data} action={action} />
        </Fold>
        <Fold id="history" title="What you did today">
          <History address={account.address} />
        </Fold>
      </div>
      <NoticeBar action={action} />
    </div>
  );
}
