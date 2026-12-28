"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet } from "@/contexts/WalletContext";
import type { AztecAccount } from "@/hooks/useAztecWallet";
import {
  fetchKYCProfile,
  fetchPortfolio,
  fetchProposals,
  fetchRewardsStats,
  fetchWithdrawableDeposits,
  type KYCProfile,
  type PortfolioData,
  type Proposal,
  type RewardsStats,
} from "@/lib/contracts";

export interface MyShare {
  account: AztecAccount;
  portfolio: PortfolioData;
  profile: KYCProfile;
  rewards: RewardsStats;
  proposals: Proposal[];
  /** The separate amounts this person put in; each comes out whole. */
  deposits: number[];
}

/** Everything about one member's money. Null data with an account means it is
 *  still loading; no account means nobody is picked yet. */
export function useMyShare(): {
  account: AztecAccount | null;
  data: MyShare | null;
  error: string | null;
  reload: () => Promise<void>;
} {
  const { activeAccount: account } = useWallet();
  const [data, setData] = useState<MyShare | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A slow answer for the previous person must not replace the current one's.
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const ticket = ++latest.current;
    if (!account) {
      setData(null);
      setError(null);
      return;
    }
    const { address, index } = account;
    try {
      const [portfolio, profile, rewards, proposals, deposits] = await Promise.all([
        fetchPortfolio(address, index),
        fetchKYCProfile(address),
        fetchRewardsStats(address, index),
        fetchProposals(address, index),
        fetchWithdrawableDeposits(address, index),
      ]);
      if (ticket !== latest.current) return;
      setData({ account, portfolio, profile, rewards, proposals, deposits });
      setError(null);
    } catch (e: unknown) {
      if (ticket !== latest.current) return;
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [account]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Never show one person's money under another person's name.
  const current = data && account && data.account.address === account.address ? data : null;
  return { account, data: current, error, reload };
}
