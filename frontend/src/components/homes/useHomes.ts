"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet } from "@/contexts/WalletContext";
import type { AztecAccount } from "@/hooks/useAztecWallet";
import {
  fetchFundStats,
  fetchFundingQueue,
  fetchGovernanceEligibility,
  fetchKYCProfile,
  fetchListings,
  fetchProposals,
  type FundStats,
  type GovernanceEligibility,
  type KYCProfile,
} from "@/lib/contracts";
import { buildHomes, type Home } from "@/lib/homes";

export interface HomesData {
  homes: Home[];
  stats: FundStats;
  /** Null while nobody is picked. */
  me: { account: AztecAccount; profile: KYCProfile; voting: GovernanceEligibility } | null;
}

/** Every home of the fund, and what the current person may do with them. */
export function useHomes(): { data: HomesData | null; error: string | null; reload: () => Promise<void> } {
  const { activeAccount } = useWallet();
  const [data, setData] = useState<HomesData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A slow answer for the previous person must not replace the current one's.
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const ticket = ++latest.current;
    try {
      const [stats, listings, proposals, queue, profile, voting] = await Promise.all([
        fetchFundStats(),
        fetchListings(),
        fetchProposals(activeAccount?.address, activeAccount?.index),
        fetchFundingQueue(),
        activeAccount ? fetchKYCProfile(activeAccount.address) : null,
        activeAccount ? fetchGovernanceEligibility(activeAccount.address, activeAccount.index) : null,
      ]);
      if (ticket !== latest.current) return;
      setData({
        homes: buildHomes(listings, proposals, queue),
        stats,
        me: activeAccount && profile && voting ? { account: activeAccount, profile, voting } : null,
      });
      setError(null);
    } catch (e: unknown) {
      if (ticket !== latest.current) return;
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [activeAccount]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, reload };
}
