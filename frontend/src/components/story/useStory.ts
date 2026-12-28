"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet } from "@/contexts/WalletContext";
import { useSimulationMode } from "@/hooks/useSimulationMode";
import { clearActivity } from "@/lib/sessionActivity";
import { fetchDemoState, runStoryAction, type DemoState } from "@/lib/stories";
import { clearVotesLocally } from "@/lib/votedStore";

export interface Story {
  /** "live" means the stories are off: they only run on made-up data. */
  mode: "loading" | "ready" | "live";
  state: DemoState | null;
  busy: boolean;
  /** What went wrong with the last load or action, in the server's words. */
  error: string | null;
  /** Run one step, then re-read the state so the story moves on from facts. */
  act: (run: () => Promise<unknown>) => Promise<void>;
  /** Put the whole demo back to its first day. */
  restart: () => Promise<void>;
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** The shared engine of the four stories. Opening a story makes the visitor its
 *  main character, so the rest of the app follows along. */
export function useStory(accountIndex: number | null): Story {
  const runtime = useSimulationMode();
  const { accounts, activeAccount, status, connect } = useWallet();
  const [state, setState] = useState<DemoState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (runtime !== "simulation") return;
    let current = true;
    fetchDemoState().then(
      (next) => current && setState(next),
      (e: unknown) => current && setError(messageOf(e))
    );
    return () => {
      current = false;
    };
  }, [runtime]);

  // Once per visit: a visitor who then picks someone else keeps their choice.
  const cast = useRef(false);
  useEffect(() => {
    if (runtime !== "simulation" || accountIndex === null || cast.current) return;
    if (accounts.length === 0 || status === "loading") return;
    cast.current = true;
    if (activeAccount?.index !== accountIndex) void connect(accountIndex);
  }, [runtime, accountIndex, accounts.length, status, activeAccount?.index, connect]);

  const act = useCallback(async (run: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await run();
      setState(await fetchDemoState());
    } catch (e: unknown) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const restart = useCallback(
    () =>
      act(async () => {
        await runStoryAction("reset");
        clearVotesLocally();
        clearActivity();
      }),
    [act]
  );

  return {
    mode: runtime === "live" ? "live" : state ? "ready" : "loading",
    state,
    busy,
    error,
    act,
    restart,
  };
}
