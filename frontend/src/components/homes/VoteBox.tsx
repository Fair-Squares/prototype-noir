"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { WhoAreYou } from "@/components/person/WhoAreYou";
import { succeeded, type Action } from "@/hooks/useAction";
import {
  attestFsftForVoting,
  castVote,
  claimProposalDistribution,
  executeProposal,
  finalizeProposal,
  type Proposal,
} from "@/lib/contracts";
import { countOf } from "@/lib/everyday";
import { formatCount } from "@/lib/format";
import type { Home } from "@/lib/homes";
import { quorumFor, votingWindowFor } from "@/lib/proposalLifecycle";
import { logActivity } from "@/lib/sessionActivity";
import { hasVotedLocally, markVoted } from "@/lib/votedStore";
import type { HomesData } from "./useHomes";

type Me = NonNullable<HomesData["me"]>;

const LINK = "font-bold text-text-1 underline underline-offset-4";

const people = (n: number) => (n === 0 ? "nobody" : countOf(n, "person", "people"));

function Count({ proposal }: { proposal: Proposal }) {
  const { total, required, yes, no } = quorumFor(proposal);
  const missing = required - total;
  return (
    <p>
      {total === 0
        ? "Nobody has voted yet."
        : `So far ${people(yes)} said yes and ${people(no)} said no.`}
      {missing > 0 ? ` The result only counts once ${countOf(missing, "more person votes", "more people vote")}.` : ""}
    </p>
  );
}

function Ballot({ home, proposal, me, action }: { home: Home; proposal: Proposal; me: Me; action: Action }) {
  const { account, profile, voting } = me;
  const [voted, setVoted] = useState(false);
  useEffect(() => setVoted(hasVotedLocally(account.address, proposal.id)), [account.address, proposal.id]);

  if (voted) {
    return <p>Your vote is in. Others see the count, never what you chose.</p>;
  }
  if (!profile.isInvestor) {
    return (
      <p>
        Only members can vote.{" "}
        <Link href="/kyc" className={LINK}>
          Become a member
        </Link>
      </p>
    );
  }
  if (!voting.canVote) {
    return (
      <>
        <p>
          Only people with money in the fund can vote.{" "}
          <Link href="/portfolio#put-in" className={LINK}>
            Put something in
          </Link>
        </p>
        {voting.hasFsftVotingAttestation ? null : (
          <>
            <p>Do you already have shares? The fund can check that privately, without telling anyone how many.</p>
            <Button
              variant="secondary"
              loading={action.busy === "check"}
              disabled={action.busy !== null}
              onClick={() =>
                void action.run("check", async () => {
                  succeeded(await attestFsftForVoting(account.address, account.index));
                  return "You can vote now.";
                })
              }
            >
              Check my shares
            </Button>
          </>
        )}
      </>
    );
  }

  const vote = (yes: boolean) =>
    action.run(yes ? "yes" : "no", async () => {
      try {
        succeeded(await castVote(account.address, proposal.id, yes, account.index));
      } catch (e: unknown) {
        // The network remembers a vote that this browser has forgotten.
        if (e instanceof Error && /already voted/i.test(e.message)) {
          markVoted(account.address, proposal.id);
          setVoted(true);
        }
        throw e;
      }
      markVoted(account.address, proposal.id);
      setVoted(true);
      logActivity(account.address, "vote", `Voted on ${home.name}`);
      return "Your vote is in.";
    });

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button loading={action.busy === "yes"} disabled={action.busy !== null} onClick={() => void vote(true)}>
          Yes, buy it
        </Button>
        <Button
          variant="secondary"
          loading={action.busy === "no"}
          disabled={action.busy !== null}
          onClick={() => void vote(false)}
        >
          No, don&apos;t
        </Button>
      </div>
      <p className="text-[0.9375rem]">You can vote once and can&apos;t change it. Nobody sees what you chose.</p>
    </>
  );
}

function Shares({ home, proposal, me, action }: { home: Home; proposal: Proposal; me: Me | null; action: Action }) {
  if (!me) return <p>The members paid for it together and hold shares in the fund for it.</p>;
  if (proposal.hasClaimed) {
    return (
      <p>
        You have your shares for this home.{" "}
        <Link href="/portfolio" className={LINK}>
          See my share
        </Link>
      </p>
    );
  }
  const shares = proposal.claimableAmount ?? 0;
  if (shares <= 0 && !(proposal.hasPrivateDeposits && proposal.distributionOpened)) {
    return <p>You had no money in this home when it was bought, so there are no shares waiting for you.</p>;
  }
  return (
    <>
      <p>
        {shares > 0
          ? `Part of it was paid with your money. ${formatCount(shares)} shares are waiting for you.`
          : "If part of it was paid with your money, your shares are waiting. Only you can see how many."}
      </p>
      <Button
        loading={action.busy === "shares"}
        disabled={action.busy !== null}
        onClick={() =>
          void action.run("shares", async () => {
            const { address, index } = me.account;
            succeeded(await claimProposalDistribution(proposal.id, address, index));
            logActivity(address, "payout-claim", `Took shares for ${home.name}`);
            return "The shares are yours.";
          })
        }
      >
        Take my shares
      </Button>
    </>
  );
}

/** The one thing a visitor can do with this home right now. */
export function VoteBox({ home, me, action }: { home: Home; me: Me | null; action: Action }) {
  const { proposal } = home;
  if (!proposal) throw new Error(`${home.key} has no vote`);
  const office = me?.account.isAdmin ?? false;
  const index = me?.account.index;

  switch (home.stage) {
    case "voting": {
      const time = votingWindowFor(proposal);
      return (
        <>
          <h2>Should the fund buy it?</h2>
          <Count proposal={proposal} />
          {me ? (
            <Ballot home={home} proposal={proposal} me={me} action={action} />
          ) : (
            <WhoAreYou title="Who are you?">Pick someone to vote as.</WhoAreYou>
          )}
          {time.kind === "timestamp" ? (
            <p className="text-[0.9375rem]">Voting ends in {time.remainingLabel}.</p>
          ) : null}
        </>
      );
    }
    case "counting":
      return (
        <>
          <h2>Voting has ended</h2>
          <Count proposal={proposal} />
          {office ? (
            <Button
              loading={action.busy === "record"}
              onClick={() =>
                void action.run("record", async () => {
                  succeeded(await finalizeProposal(proposal.id, index));
                  return "The result is recorded.";
                })
              }
            >
              Record the result
            </Button>
          ) : (
            <p>The fund office still has to record the result.</p>
          )}
        </>
      );
    case "waiting":
      return (
        <>
          <h2>The members said yes</h2>
          {proposal.listingId != null ? (
            <p>
              {home.affordable === false
                ? "The fund buys it once there's enough free money."
                : "It's in line to be bought. The home with the best advice from the council goes first."}{" "}
              <Link href="/fund" className={LINK}>
                See the line
              </Link>
            </p>
          ) : office ? (
            <Button
              loading={action.busy === "buy"}
              onClick={() =>
                void action.run("buy", async () => {
                  succeeded(await executeProposal(proposal.id, 0, index));
                  return `The fund bought ${home.name}.`;
                })
              }
            >
              Buy this home
            </Button>
          ) : (
            <p>The fund office still has to complete the purchase.</p>
          )}
        </>
      );
    case "owned":
      return (
        <>
          <h2>The fund owns it</h2>
          <Shares home={home} proposal={proposal} me={me} action={action} />
        </>
      );
    case "voted_down":
      return (
        <>
          <h2>The members said no</h2>
          <p>The fund won&apos;t buy this home. The owner can sell it to someone else.</p>
        </>
      );
    default:
      throw new Error(`${home.key} has a vote but is at "${home.stage}"`);
  }
}
