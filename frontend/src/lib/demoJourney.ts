/**
 * The saver's story (/demo/saver) — its state machine.
 *
 * The stage is DERIVED from the simulation snapshot (never stored client-side),
 * so a refresh, a second tab or a trip through the regular app all land the
 * visitor back on the right step.
 */
import type { SimDemoSnapshot } from "./simulationStore";

export type DemoSnapshot = SimDemoSnapshot;

/** The persona the tour plays: the seeded, not-yet-verified test4 account. */
export const DEMO_ACCOUNT_INDEX = 4;
/** The featured home the tour votes on: the Maashaven proposal. */
export const DEMO_PROPOSAL_ID = 0;

export type DemoStage =
  | "verify"
  | "invest"
  | "vote"
  | "vote_expired"
  | "fund_home"
  | "rejected"
  | "claim_shares"
  | "collect_rent"
  | "use_rent"
  | "done";

/** The five steps shown as houses along the story's street. */
export const DEMO_STEPS = ["Join", "Put in", "Vote", "Share", "Rent"] as const;

const STEP_OF_STAGE: Record<DemoStage, number> = {
  verify: 0,
  invest: 1,
  vote: 2,
  vote_expired: 2,
  fund_home: 2,
  rejected: 2,
  claim_shares: 3,
  collect_rent: 4,
  use_rent: 4,
  done: DEMO_STEPS.length,
};

export function deriveDemoStage(s: DemoSnapshot): DemoStage {
  if (!s.verified) return "verify";
  if (s.deposited <= 0 && s.shares <= 0) return "invest";

  const { status, votingOpen } = s.proposal;
  if (status === 0) {
    if (s.hasVoted) return "fund_home";
    return votingOpen ? "vote" : "vote_expired";
  }
  if (status === 2) return "rejected";
  // Approved but not yet bought: the shortcut finishes the purchase.
  if (status === 1 || !s.proposal.distributionOpened) return "fund_home";

  if (!s.hasClaimedShares) return "claim_shares";
  if (s.rentClaimable > 0) return "use_rent";
  if (s.rentWithdrawn + s.rentReinvested > 0) return "done";
  return "collect_rent";
}

/** Zero-based index into DEMO_STEPS; DEMO_STEPS.length once finished. */
export function demoStepIndex(stage: DemoStage): number {
  return STEP_OF_STAGE[stage];
}

/** What Sofie can put in: small enough to feel like a saver, all within the
 *  persona's starting balance. */
export const DEMO_INVEST_PRESETS = [500, 1_000, 5_000] as const;
