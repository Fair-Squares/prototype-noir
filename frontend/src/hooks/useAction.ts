"use client";

import { useCallback, useState } from "react";

export interface Notice {
  tone: "success" | "danger";
  text: string;
}

export interface Action {
  /** The key of the action that is running. */
  busy: string | null;
  notice: Notice | null;
  dismiss: () => void;
  /** Run one action and show its closing sentence, or what went wrong. */
  run: (key: string, work: () => Promise<string>) => Promise<boolean>;
}

/** One action at a time; the page is read again after each one that worked. */
export function useAction(reload: () => Promise<void>): Action {
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const run = useCallback(
    async (key: string, work: () => Promise<string>) => {
      setBusy(key);
      setNotice(null);
      try {
        const text = await work();
        await reload();
        setNotice({ tone: "success", text });
        return true;
      } catch (e: unknown) {
        setNotice({ tone: "danger", text: e instanceof Error ? e.message : String(e) });
        return false;
      } finally {
        setBusy(null);
      }
    },
    [reload]
  );

  const dismiss = useCallback(() => setNotice(null), []);
  return { busy, notice, dismiss, run };
}

/** API answers can carry `success: false` with a 200, so check both. */
export function succeeded<T extends { success: boolean; error?: string }>(result: T): T {
  if (!result.success) throw new Error(result.error ?? "That didn't work.");
  return result;
}
