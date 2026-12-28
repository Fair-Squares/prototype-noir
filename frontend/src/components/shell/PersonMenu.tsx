"use client";

import { useEffect, useRef, useState } from "react";
import { useWallet } from "@/contexts/WalletContext";
import { personForAccount } from "@/lib/people";
import { Face } from "./Face";

/**
 * Who the visitor is playing. The demo has no sign-in: every person is a test
 * account, shown by name, and switching is one tap.
 */
export default function PersonMenu() {
  const { status, activeAccount, accounts, error, connect, disconnect, generateDevAccount } = useWallet();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const busy = status === "loading";
  const current = activeAccount ? personForAccount(activeAccount) : null;
  // The fund office can do things no visitor can, so it is listed last.
  const people = [...accounts].sort((a, b) => Number(a.isAdmin) - Number(b.isAdmin) || a.index - b.index);

  const choose = (run: () => unknown) => {
    void run();
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="person-menu"
        aria-busy={busy || undefined}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 items-center gap-2.5 rounded-full py-1 pl-1 pr-3 font-semibold hover:bg-ink-100"
      >
        {current ? <Face src={current.face} name={current.name} /> : null}
        <span className={current ? "" : "pl-2"}>
          {current ? (
            <>
              <span className="sr-only">You are </span>
              {current.name}
            </>
          ) : (
            "Who are you?"
          )}
        </span>
        <svg viewBox="0 0 12 8" className="h-2 w-3" aria-hidden="true">
          <path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div
          id="person-menu"
          className="absolute right-0 z-50 mt-2 max-h-[calc(100dvh-10rem)] w-[min(21rem,calc(100vw-2.5rem))] overflow-y-auto overscroll-contain rounded-2xl border border-border-strong bg-card py-2 shadow-[0_12px_40px_rgba(35,30,35,0.16)]"
        >
          <p className="px-4 pb-2 pt-1 text-[0.9375rem] text-text-2">
            This is a demo, so you can be anyone. No sign-in, no real money.
          </p>
          {error ? <p className="px-4 pb-2 text-[0.9375rem] text-danger">{error}</p> : null}
          <ul>
            {people.map((account) => {
              const person = personForAccount(account);
              const isCurrent = account.index === activeAccount?.index;
              return (
                <li key={account.index}>
                  <button
                    type="button"
                    aria-pressed={isCurrent}
                    onClick={() => choose(() => connect(account.index))}
                    className={`flex w-full items-center gap-3 px-4 py-2 text-left focus-visible:outline-offset-[-3px] ${isCurrent ? "bg-fs-mint" : "hover:bg-ink-50"}`}
                  >
                    <Face src={person.face} name={person.name} className="h-11 w-11" />
                    <span className="min-w-0">
                      <span className="block font-semibold leading-tight">{person.name}</span>
                      <span className="block text-[0.875rem] leading-snug text-text-2">{person.role}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-1 border-t border-border pt-1">
            <button
              type="button"
              onClick={() => choose(generateDevAccount)}
              className="block min-h-11 w-full px-4 text-left hover:bg-ink-50 focus-visible:outline-offset-[-3px]"
            >
              Add someone new
            </button>
            {activeAccount ? (
              <button
                type="button"
                onClick={() => choose(disconnect)}
                className="block min-h-11 w-full px-4 text-left hover:bg-ink-50 focus-visible:outline-offset-[-3px]"
              >
                Just look around
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
