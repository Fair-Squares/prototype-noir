"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { succeeded, type Action } from "@/hooks/useAction";
import { withdrawFunds } from "@/lib/contracts";
import { formatEUR } from "@/lib/format";
import { logActivity } from "@/lib/sessionActivity";
import type { MyShare } from "./useMyShare";

export function TakeOut({ share, action }: { share: MyShare; action: Action }) {
  const { account, deposits } = share;
  const { address, index } = account;
  const [asking, setAsking] = useState<number | null>(null);

  if (deposits.length === 0) {
    return <p className="text-text-2">You have nothing in the fund to take out.</p>;
  }

  const takeOut = (amount: number, key: string) =>
    action.run(key, async () => {
      succeeded(await withdrawFunds(address, amount, index));
      logActivity(address, "withdraw", `Took out ${formatEUR(amount)}`);
      return `${formatEUR(amount)} is back on your account.`;
    });

  return (
    <>
      <p className="max-w-[40rem] text-text-2">
        Each amount comes out as a whole, as long as the fund has enough free money. Money that is tied up
        in homes can&apos;t always come out straight away.
      </p>
      <ul className="mt-5 max-w-[40rem]">
        {deposits.map((amount, i) => {
          const key = `out-${i}`;
          return (
            <li
              key={key}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border-strong py-3"
            >
              <span className="text-[1.125rem] font-bold tabular-nums">{formatEUR(amount)}</span>
              {asking === i ? (
                <span className="flex flex-wrap gap-3">
                  <Button
                    size="sm"
                    autoFocus
                    loading={action.busy === key}
                    disabled={action.busy !== null}
                    onClick={() => void takeOut(amount, key).then(() => setAsking(null))}
                  >
                    Yes, take out {formatEUR(amount)}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setAsking(null)}>
                    Keep it in
                  </Button>
                </span>
              ) : (
                <Button size="sm" variant="secondary" disabled={action.busy !== null} onClick={() => setAsking(i)}>
                  Take it out
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
