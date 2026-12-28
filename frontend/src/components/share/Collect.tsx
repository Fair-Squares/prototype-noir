"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { succeeded, type Action } from "@/hooks/useAction";
import { claimProposalDistribution, claimRent, reinvestRent } from "@/lib/contracts";
import { whatItBuys } from "@/lib/everyday";
import { formatCount, formatEURDecimals } from "@/lib/format";
import { homeTitle } from "@/lib/homes";
import { logActivity } from "@/lib/sessionActivity";
import type { MyShare } from "./useMyShare";

function Row({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <li className="gap-8 border-t border-border-strong py-6 sm:flex sm:items-center sm:justify-between">
      <div className="max-w-[34rem]">
        <h3>{title}</h3>
        <p className="mt-1 text-text-2">{children}</p>
      </div>
      <div className="mt-4 flex shrink-0 flex-wrap gap-3 sm:mt-0">{actions}</div>
    </li>
  );
}

/** Rent and shares that are waiting for this member. */
export function Collect({ share, action }: { share: MyShare; action: Action }) {
  const { account, portfolio, proposals } = share;
  const { address, index } = account;
  const rent = portfolio.rentClaimable ?? 0;
  // Private deposits can't be counted from outside, so their owner is offered
  // the shares without a number instead of being told there are none.
  const waiting = proposals.filter(
    (p) => !p.hasClaimed && ((p.claimableAmount ?? 0) > 0 || (p.hasPrivateDeposits && p.distributionOpened))
  );
  const idle = action.busy === null;

  if (rent <= 0 && waiting.length === 0) {
    return (
      <p className="max-w-[40rem] text-text-2">
        Nothing right now. Rent arrives when the people in the homes have paid, and shares when the fund
        buys a home with your money in it.
      </p>
    );
  }

  return (
    <ul>
      {rent > 0 ? (
        <Row
          title={`${formatEURDecimals(rent)} in rent`}
          actions={
            <>
              <Button
                loading={action.busy === "rent-out"}
                disabled={!idle}
                onClick={() =>
                  void action.run("rent-out", async () => {
                    succeeded(await claimRent(address, index));
                    logActivity(address, "rent-withdraw", `Took out ${formatEURDecimals(rent)} in rent`);
                    return "The rent is on your account.";
                  })
                }
              >
                Take it out
              </Button>
              <Button
                variant="secondary"
                loading={action.busy === "rent-stay"}
                disabled={!idle}
                onClick={() =>
                  void action.run("rent-stay", async () => {
                    succeeded(await reinvestRent(address, index));
                    logActivity(address, "rent-reinvest", `Left ${formatEURDecimals(rent)} of rent in the fund`);
                    return "The rent stays in the fund and helps buy the next home.";
                  })
                }
              >
                Leave it in the fund
              </Button>
            </>
          }
        >
          Your part of what all the homes brought in. Roughly {whatItBuys(rent)}.
        </Row>
      ) : null}
      {waiting.map((proposal) => {
        const { name } = homeTitle(proposal);
        const shares = proposal.claimableAmount ?? 0;
        const key = `shares-${proposal.id}`;
        return (
          <Row
            key={key}
            title={shares > 0 ? `${formatCount(shares)} shares for ${name}` : `Shares for ${name}`}
            actions={
              <Button
                loading={action.busy === key}
                disabled={!idle}
                onClick={() =>
                  void action.run(key, async () => {
                    succeeded(await claimProposalDistribution(proposal.id, address, index));
                    logActivity(address, "payout-claim", `Took shares for ${name}`);
                    return "The shares are yours.";
                  })
                }
              >
                Take my shares
              </Button>
            }
          >
            {shares > 0
              ? "The fund bought this home with some of your money."
              : "If some of your money went into this home, your shares are waiting. Only you can see how many."}
          </Row>
        );
      })}
    </ul>
  );
}
