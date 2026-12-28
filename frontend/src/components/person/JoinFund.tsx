"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { WhoAreYou } from "@/components/person/WhoAreYou";
import { Alert, Button } from "@/components/ui";
import { useWallet } from "@/contexts/WalletContext";
import { succeeded } from "@/hooks/useAction";
import { fetchKYCProfile, registerKYC } from "@/lib/contracts";

const POLL_EVERY_MS = 3_000;
const MAX_POLLS = 100;

interface CheckRequest {
  qrUrl: string;
  requestId: string;
  /** Demo networks approve everyone at once. */
  devMode: boolean;
}

async function requestCheck(userAddress: string): Promise<CheckRequest> {
  const res = await fetch("/api/zkpassport/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userAddress }),
  });
  const body = (await res.json()) as Partial<CheckRequest> & { error?: string };
  if (!res.ok) throw new Error(body.error ?? "The check could not be started.");
  if (!body.qrUrl || !body.requestId) throw new Error("The check came back without a link.");
  return { qrUrl: body.qrUrl, requestId: body.requestId, devMode: body.devMode ?? false };
}

async function isApproved(requestId: string): Promise<boolean> {
  const res = await fetch(`/api/zkpassport/status?requestId=${encodeURIComponent(requestId)}`);
  const body = (await res.json()) as { verified?: boolean; error?: string };
  if (!res.ok) throw new Error(body.error ?? "The result of the check could not be read.");
  return body.verified ?? false;
}

export function JoinFund() {
  const { activeAccount } = useWallet();
  const address = activeAccount?.address ?? null;
  const [member, setMember] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopWaiting = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => {
    let current = true;
    setMember(null);
    setBusy(false);
    setLink(null);
    setError(null);
    if (address) {
      fetchKYCProfile(address).then(
        (profile) => current && setMember(profile.isInvestor),
        (e: unknown) => current && setError(e instanceof Error ? e.message : String(e))
      );
    }
    return () => {
      current = false;
      stopWaiting();
    };
  }, [address, stopWaiting]);

  if (!address) {
    return <WhoAreYou title="Who wants to join?">Sofie is the one who isn&apos;t a member yet.</WhoAreYou>;
  }

  const fail = (e: unknown) => {
    stopWaiting();
    setBusy(false);
    setLink(null);
    setError(e instanceof Error ? e.message : String(e));
  };

  const join = async (devMode: boolean) => {
    succeeded(await registerKYC(address, devMode));
    setMember(true);
    setBusy(false);
    setLink(null);
  };

  const waitForApproval = (requestId: string, pollsLeft: number) => {
    timer.current = setTimeout(async () => {
      try {
        if (await isApproved(requestId)) return await join(false);
        if (pollsLeft === 0) throw new Error("The check took too long. Start it again when you're ready.");
        waitForApproval(requestId, pollsLeft - 1);
      } catch (e: unknown) {
        fail(e);
      }
    }, POLL_EVERY_MS);
  };

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const request = await requestCheck(address);
      if (request.devMode) return await join(true);
      setLink(request.qrUrl);
      waitForApproval(request.requestId, MAX_POLLS);
    } catch (e: unknown) {
      fail(e);
    }
  };

  if (member) {
    return (
      <section>
        <h2>You&apos;re a member</h2>
        <p className="mt-3 max-w-[40rem] text-text-2">You can put money in now, and vote on the next home.</p>
        <Button href="/portfolio#put-in" className="mt-6">
          Put money in
        </Button>
      </section>
    );
  }

  return (
    <section>
      <h2>Show that you&apos;re a real person</h2>
      <p className="mt-3 max-w-[40rem] text-text-2">
        You show your passport to an app on your own phone. The fund only hears that you&apos;re an adult and
        a real person. It doesn&apos;t get your name or a copy of your passport.
      </p>
      <Button className="mt-6" loading={busy} disabled={member === null} onClick={() => void start()}>
        Show my passport
      </Button>
      <div aria-live="polite">
        {link ? (
          <p className="mt-5 max-w-[40rem]">
            <a href={link} className="font-bold underline underline-offset-4">
              Open the passport app
            </a>{" "}
            on your phone (it&apos;s called zkPassport) and approve the request. This page notices when
            you&apos;re done.
          </p>
        ) : null}
        {error ? (
          <Alert tone="danger" title="That didn't work" className="mt-5">
            {error}
          </Alert>
        ) : null}
      </div>
      <p className="mt-8 max-w-[40rem] border-l-[3px] border-fs-teal pl-4 text-text-2">
        In this demo everyone passes, and nobody asks for your real passport. Prefer to be shown around?{" "}
        <Link href="/demo/saver" className="font-bold text-text-1 underline underline-offset-4">
          Follow Sofie&apos;s story
        </Link>
      </p>
    </section>
  );
}
