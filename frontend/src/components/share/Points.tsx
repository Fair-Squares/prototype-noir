"use client";

import { Button } from "@/components/ui";
import { succeeded, type Action } from "@/hooks/useAction";
import { attestFsftForRewards, claimRewards } from "@/lib/contracts";
import { formatCount } from "@/lib/format";
import { logActivity } from "@/lib/sessionActivity";
import type { MyShare } from "./useMyShare";

/** Participation points, kept apart from money on purpose. */
export function Points({ share, action }: { share: MyShare; action: Action }) {
  const { account, rewards, portfolio } = share;
  const { address, index } = account;
  const points = Math.floor(rewards.claimable);
  const idle = action.busy === null;
  const needsCheck = portfolio.balance > 0 && !rewards.fsftRewardsAttested;

  return (
    <div className="max-w-[40rem] space-y-4 text-text-2">
      <p>
        Members get points for putting money in, holding shares and voting. Points aren&apos;t money, and
        whether a real fund would have them is still open.
      </p>
      <p>
        You have {formatCount(rewards.balance)} points.{" "}
        {rewards.eligibility.canClaimNow ? "New ones are waiting for you." : "No new ones are waiting."}
      </p>
      <div className="flex flex-wrap gap-3">
        {rewards.eligibility.canClaimNow ? (
          <Button
            variant="secondary"
            loading={action.busy === "points"}
            disabled={!idle}
            onClick={() =>
              void action.run("points", async () => {
                succeeded(await claimRewards(address, index));
                logActivity(address, "rewards-claim", `Collected ${formatCount(points)} points`);
                return "The points are yours.";
              })
            }
          >
            Collect my points
          </Button>
        ) : null}
        {needsCheck ? (
          <Button
            variant="secondary"
            loading={action.busy === "points-check"}
            disabled={!idle}
            onClick={() =>
              void action.run("points-check", async () => {
                succeeded(await attestFsftForRewards(address, index));
                return "Your shares count towards your points from now on.";
              })
            }
          >
            Count my shares too
          </Button>
        ) : null}
      </div>
    </div>
  );
}
