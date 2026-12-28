"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import { succeeded, type Action } from "@/hooks/useAction";
import { depositFunds, requestTestEur } from "@/lib/contracts";
import { partOfAHouse } from "@/lib/everyday";
import { formatEUR } from "@/lib/format";
import { logActivity } from "@/lib/sessionActivity";
import type { MyShare } from "./useMyShare";

const SUGGESTIONS = [500, 1_000, 5_000] as const;
const DEMO_TOP_UP = 10_000;

export function PutIn({ share, action }: { share: MyShare; action: Action }) {
  const { account, portfolio, profile } = share;
  const { address, index } = account;
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  if (!profile.isInvestor) {
    return (
      <p className="max-w-[40rem] text-text-2">
        The fund first needs to know that you&apos;re a real person.{" "}
        <Link href="/kyc" className="font-bold text-text-1 underline underline-offset-4">
          Become a member
        </Link>
      </p>
    );
  }

  const available = portfolio.eurBalance;
  const amount = Number(text);
  const valid = text.trim() !== "" && Number.isInteger(amount) && amount > 0;
  const idle = action.busy === null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const wrong = !valid
      ? "Fill in a whole amount, without cents."
      : amount > available
        ? `You have ${formatEUR(available)} to put in.`
        : null;
    setProblem(wrong);
    if (wrong) {
      input.current?.focus();
      return;
    }
    const done = await action.run("put-in", async () => {
      succeeded(await depositFunds(address, amount, index));
      logActivity(address, "deposit", `Put in ${formatEUR(amount)}`);
      return `You put in ${formatEUR(amount)}.`;
    });
    if (done) setText("");
  };

  return (
    <div className="max-w-[34rem]">
      <p className="text-text-2">
        You have <strong className="text-text-1">{formatEUR(available)}</strong> of made-up money on your
        account.{" "}
        <button
          type="button"
          disabled={!idle}
          onClick={() =>
            void action.run("top-up", async () => {
              succeeded(await requestTestEur(address, DEMO_TOP_UP, index));
              return `${formatEUR(DEMO_TOP_UP)} of made-up money added to your account.`;
            })
          }
          className="min-h-11 font-bold text-text-1 underline underline-offset-4 disabled:opacity-50"
        >
          Add more
        </button>
      </p>
      <form noValidate onSubmit={(e) => void submit(e)} className="mt-4">
        <label htmlFor="put-in-amount" className="block font-bold">
          How much, in euros?
        </label>
        <div className="mt-2 flex flex-wrap gap-3">
          <input
            ref={input}
            id="put-in-amount"
            name="amount"
            type="number"
            inputMode="numeric"
            min="1"
            autoComplete="off"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setProblem(null);
            }}
            aria-invalid={problem ? true : undefined}
            aria-describedby="put-in-help"
            className="h-12 w-40 rounded-xl border-2 border-ink-300 bg-card px-4 text-[1.125rem] tabular-nums aria-[invalid=true]:border-danger"
          />
          <Button type="submit" loading={action.busy === "put-in"} disabled={!idle}>
            Put it in
          </Button>
        </div>
        <p id="put-in-help" role={problem ? "alert" : undefined} className={`mt-2 ${problem ? "text-danger" : "text-text-2"}`}>
          {problem ?? (valid ? `In a house, that pays for roughly ${partOfAHouse(amount)}.` : "Any whole amount will do.")}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5">
          {SUGGESTIONS.filter((s) => s <= available).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setText(String(s));
                setProblem(null);
              }}
              className="min-h-11 font-bold underline underline-offset-4"
            >
              {formatEUR(s)}
            </button>
          ))}
        </div>
      </form>
      <p className="mt-4 text-text-2">
        Nobody else sees how much you put in. A return isn&apos;t guaranteed, and shares can lose value.
      </p>
    </div>
  );
}
