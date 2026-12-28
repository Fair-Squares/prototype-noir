"use client";

import { Face } from "@/components/shell/Face";
import { useWallet } from "@/contexts/WalletContext";
import { personForAccount } from "@/lib/people";

/** Asks who the visitor wants to be, for pages that are about one person. */
export function WhoAreYou({ title, children }: { title: string; children: React.ReactNode }) {
  const { accounts, connect, error } = useWallet();
  // The fund office runs the fund; it has no share of its own to look at.
  const people = accounts.filter((a) => !a.isAdmin);
  return (
    <section>
      <h2>{title}</h2>
      <p className="mt-2 max-w-[40rem] text-text-2">{children}</p>
      {error ? <p className="mt-2 text-danger">{error}</p> : null}
      <ul className="mt-5 grid gap-x-8 sm:grid-cols-2">
        {people.map((account) => {
          const person = personForAccount(account);
          return (
            <li key={account.index} className="border-t border-border-strong">
              <button
                type="button"
                onClick={() => void connect(account.index)}
                className="flex w-full items-center gap-4 py-4 text-left hover:bg-fs-mint"
              >
                <Face src={person.face} name={person.name} className="h-14 w-14" />
                <span>
                  <span className="block font-display text-[1.25rem] font-extrabold leading-tight">{person.name}</span>
                  <span className="block text-text-2">{person.role}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
