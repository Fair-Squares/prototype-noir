/**
 * The four demo stories (/demo/*): who plays them, which simulated home each
 * one follows, and the step each one is on.
 *
 * Steps are DERIVED from the simulation's state, never stored in the browser, so
 * a refresh or a detour through the rest of the app lands the visitor back
 * where they were. The saver's story has its own state machine in
 * lib/demoJourney.ts.
 */
import type { SimStoryHome, SimStoryHomes } from "./simulationStore";
import type { DemoSnapshot } from "./demoJourney";

export type StoryHome = SimStoryHome;
export type StoryHomes = SimStoryHomes;

/** Marieke, an ordinary member who opens votes and votes in other stories. */
export const MEMBER_ACCOUNT_INDEX = 1;
/** Samir, who sits on the housing council. */
export const COUNCIL_ACCOUNT_INDEX = 2;
/** Henk, who sells a home to the fund. */
export const SELLER_ACCOUNT_INDEX = 3;
/** The seeded home waiting for the council's advice. */
export const COUNCIL_LISTING_ID = 0;
/** The home the fund already owns, which the home seeker visits. */
export const SEEKER_PROPOSAL_ID = 3;

// ── Seller ────────────────────────────────────────────────────────────────────

export const SELLER_STEPS = ["Offer", "Check", "Vote", "Sold"] as const;

export type SellerStage =
  | "offer"
  | "check"
  | "turned_down"
  | "vote"
  | "voted_down"
  | "buy"
  | "sold";

export function deriveSellerStage(home: StoryHome | null): SellerStage {
  if (!home) return "offer";
  if (home.listingStatus === 4) return "turned_down";
  if (home.proposalStatus === null) return "check";
  switch (home.proposalStatus) {
    case 0:
      return "vote";
    case 1:
      return "buy";
    case 2:
      return "voted_down";
    case 3:
      return "sold";
    default:
      throw new Error(`Unknown proposal status: ${home.proposalStatus}`);
  }
}

const SELLER_STEP_OF: Record<SellerStage, number> = {
  offer: 0,
  check: 1,
  turned_down: 1,
  vote: 2,
  voted_down: 2,
  buy: 3,
  sold: SELLER_STEPS.length,
};

export function sellerStepIndex(stage: SellerStage): number {
  return SELLER_STEP_OF[stage];
}

/** Prices the seller can ask. All fit the fund's free money at the start of the
 *  demo, also after the members have bought the first home. */
export const SELLER_PRICES = [185_000, 215_000, 240_000] as const;

// ── Housing council ───────────────────────────────────────────────────────────

export const COUNCIL_STEPS = ["Look", "Advise"] as const;

export type CouncilStage = "review" | "approved" | "handed_over" | "turned_down";

export function deriveCouncilStage(home: StoryHome): CouncilStage {
  switch (home.listingStatus) {
    case 1:
      return "review";
    case 2:
      return "approved";
    case 3:
      return "handed_over";
    case 4:
      return "turned_down";
    default:
      throw new Error(`Unknown listing status: ${home.listingStatus}`);
  }
}

export const COUNCIL_QUESTIONS = [
  { key: "condition", question: "Is the house in good shape?" },
  { key: "price", question: "Is the price fair?" },
  { key: "need", question: "Does this street need affordable homes?" },
] as const;

export type CouncilAnswer = "yes" | "unsure" | "no";

const ANSWER_POINTS: Record<CouncilAnswer, number> = { yes: 100, unsure: 50, no: 0 };

/** The council's advice as the 0 to 100 score the fund orders approved homes by. */
export function councilScore(answers: readonly CouncilAnswer[]): number {
  if (answers.length === 0) throw new Error("A score needs at least one answer");
  const total = answers.reduce((sum, a) => sum + ANSWER_POINTS[a], 0);
  return Math.round(total / answers.length);
}

// ── Home seeker ───────────────────────────────────────────────────────────────

export const SEEKER_STEPS = ["Rent today", "The home", "The promise", "Who gets it"] as const;

// ── Client calls ──────────────────────────────────────────────────────────────

export interface DemoState {
  snapshot: DemoSnapshot;
  homes: StoryHomes;
}

export type StoryAction =
  | "reset"
  | "fund_home"
  | "collect_rent"
  | "seller_check"
  | "seller_vote"
  | "seller_buy"
  | "council_open_vote"
  | "try_higher_rent";

async function demoRequest<T>(init?: RequestInit): Promise<T & DemoState> {
  const res = await fetch("/api/demo", { cache: "no-store", ...init });
  const body = (await res.json()) as Partial<T & DemoState> & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `Demo request failed (${res.status})`);
  if (!body.snapshot || !body.homes) throw new Error("Malformed demo response");
  return body as T & DemoState;
}

export function fetchDemoState(): Promise<DemoState> {
  return demoRequest();
}

export function runStoryAction(action: StoryAction): Promise<DemoState & { refused?: boolean }> {
  return demoRequest({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
}
