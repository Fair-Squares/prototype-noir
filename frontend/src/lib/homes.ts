/**
 * One home, one story. A home starts as an owner's offer and may become a vote,
 * a purchase and an owned house. The app shows it as the same home throughout,
 * so this module joins the three records behind it and says in plain words where
 * it is.
 */
import type { FundingQueueEntry, Listing, Proposal } from "./contracts";
import { votingWindowFor } from "./proposalLifecycle";

export type HomeStage =
  | "review" // offered, waiting for the housing council
  | "ready" // council approved, vote not opened yet
  | "voting" // members are voting
  | "counting" // vote closed, result not recorded yet
  | "waiting" // approved, waiting to be bought
  | "owned" // the fund owns it
  | "turned_down" // the housing council said no
  | "voted_down"; // the members said no

export interface Home {
  key: string;
  stage: HomeStage;
  name: string;
  place: string | null;
  description: string | null;
  priceEur: number;
  listing: Listing | null;
  proposal: Proposal | null;
  /** The fund has enough free money to buy it now; null when not in line. */
  affordable: boolean | null;
}

/** Titles read "Name — Place". Live titles are not stored on the network, so
 *  those homes are numbered instead. */
export function splitTitle(title: string): { name: string; place: string | null } {
  const [name, place] = title.split(" — ");
  return { name, place: place ?? null };
}

const NUMBERED_TITLE = /^Proposal #\d+$/;

export function homeTitle(proposal: Pick<Proposal, "id" | "title">): {
  name: string;
  place: string | null;
} {
  if (!proposal.title || NUMBERED_TITLE.test(proposal.title)) {
    return { name: `Home ${proposal.id + 1}`, place: null };
  }
  return splitTitle(proposal.title);
}

export function proposalStage(proposal: Proposal): HomeStage {
  if (proposal.status === 2) return "voted_down";
  if (proposal.status === 3 || proposal.distributionOpened) return "owned";
  if (proposal.status === 1) return "waiting";
  return votingWindowFor(proposal).closed ? "counting" : "voting";
}

function listingStage(listing: Listing): HomeStage {
  if (listing.status === 1) return "review";
  if (listing.status === 2) return "ready";
  if (listing.status === 4) return "turned_down";
  throw new Error(`Listing ${listing.id} has an unexpected status: ${listing.status}`);
}

export function buildHomes(
  listings: Listing[],
  proposals: Proposal[],
  queue: FundingQueueEntry[]
): Home[] {
  const listingFor = new Map(
    listings.filter((l) => l.proposalId !== null).map((l) => [l.proposalId, l])
  );
  const inLine = new Map(queue.map((q) => [q.proposalId, q.fundable]));

  const voted = proposals.map((proposal): Home => ({
    key: `home-${proposal.id}`,
    stage: proposalStage(proposal),
    ...homeTitle(proposal),
    description: proposal.description || null,
    priceEur: proposal.amount,
    listing: listingFor.get(proposal.id) ?? null,
    proposal,
    affordable: inLine.get(proposal.id) ?? null,
  }));

  // Status 3 means "put to the members": the proposal above already shows it.
  const offered = listings
    .filter((l) => l.proposalId === null && l.status !== 3)
    .map((listing): Home => ({
      key: `offer-${listing.id}`,
      stage: listingStage(listing),
      ...(listing.title ? splitTitle(listing.title) : { name: `Offered home ${listing.id + 1}`, place: null }),
      description: null,
      priceEur: listing.askEur,
      listing,
      proposal: null,
      affordable: null,
    }));

  return [...voted, ...offered];
}

/** The Homes page sections, in the order a visitor can do something. */
export const HOME_GROUPS: ReadonlyArray<{
  title: string;
  note: string;
  stages: readonly HomeStage[];
}> = [
  {
    title: "Members are voting",
    note: "Everyone with money in the fund has one vote, however much they put in.",
    stages: ["voting", "counting"],
  },
  {
    title: "Being checked",
    note: "The housing council looks at the state of the house, the price and the need.",
    stages: ["review", "ready"],
  },
  {
    title: "Approved, not bought yet",
    note: "The members said yes. The fund buys a home when it has enough free money.",
    stages: ["waiting"],
  },
  {
    title: "Owned by the fund",
    note: "Bought together. The rent goes to the members.",
    stages: ["owned"],
  },
  {
    title: "Not going ahead",
    note: "The housing council or the members said no.",
    stages: ["turned_down", "voted_down"],
  },
];

export const STAGE_LABEL: Record<HomeStage, string> = {
  review: "With the housing council",
  ready: "Approved by the council",
  voting: "Voting open",
  counting: "Voting ended",
  waiting: "Approved",
  owned: "Owned by the fund",
  turned_down: "Turned down by the council",
  voted_down: "Rejected",
};

/** The highest monthly rent the members agreed to for a home, floored at each
 *  step exactly like the contract; null when no promise is attached. */
export function rentPromise(proposal: Proposal): { monthlyEur: number; years: number } | null {
  if (!proposal.covenant?.isSet) return null;
  const yearly = Math.floor((proposal.amount * proposal.covenant.rentCeilingBps) / 10_000);
  return { monthlyEur: Math.floor(yearly / 12), years: proposal.covenant.lockYears };
}


