/**
 * simulationStore.ts — State for simulation mode (Vercel / no Aztec node).
 *
 * Each visitor has their own state: API routes run inside `withDemoSession`
 * (demoSession.ts), which supplies it for the length of one request.
 *
 * Prototype v3 capabilities:
 * - Investor-gated deposits, governance, and FSFT/EUR DEX
 * - Quorum-aware governance + permissionless claim flow
 * - Voting eligibility gate (investor + economic exposure)
 * - Protocol token emissions + claiming
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { DEMO_ACCOUNT_INDEX, DEMO_PROPOSAL_ID } from "./demoJourney";
import { sharePriceFromBps, shareValueAtPurchase } from "./shareValue";
import {
  COUNCIL_ACCOUNT_INDEX,
  COUNCIL_LISTING_ID,
  MEMBER_ACCOUNT_INDEX,
  SEEKER_PROPOSAL_ID,
  SELLER_ACCOUNT_INDEX,
} from "./stories";

// ── Accounts ─────────────────────────────────────────────────────────────────

export const SIM_ACCOUNTS = [
  { index: 0, alias: "test0 (admin)", address: "0x089323ce9a610e9f013b661ce80dde444b554e9f6ed9f5167adb234668f0af72", isAdmin: true },
  { index: 1, alias: "test1",         address: "0x1000000000000000000000000000000000000000000000000000000000000001", isAdmin: false },
  { index: 2, alias: "test2",         address: "0x1000000000000000000000000000000000000000000000000000000000000002", isAdmin: false },
  { index: 3, alias: "test3",         address: "0x1000000000000000000000000000000000000000000000000000000000000003", isAdmin: false },
  { index: 4, alias: "test4",         address: "0x1000000000000000000000000000000000000000000000000000000000000004", isAdmin: false },
];

// ── Constants ────────────────────────────────────────────────────────────────

const DEX_PRICE_BAND_BPS = Number(process.env.DEX_PRICE_BAND_BPS ?? "200") || 200; // +/-2%
const DEX_DEFAULT_TTL_SECONDS = 30 * 60; // 30 minutes
const REWARD_TOKEN_SYMBOL = "FSP";
const REWARD_TOKEN_TOTAL_SUPPLY = 10_000_000;
const REWARD_DISTRIBUTION_POOL = 8_000_000;
const REWARD_YEARS = 10;
const EPOCHS_PER_YEAR = 12;
const TOTAL_REWARD_EPOCHS = REWARD_YEARS * EPOCHS_PER_YEAR;
const EPOCH_MS = 30 * 24 * 60 * 60 * 1000; // simplified 30-day monthly epochs
const REWARD_START_MS = Date.UTC(2026, 0, 1, 0, 0, 0);

// 13,12,11,10,10,10,9,9,8,8 (% of the 8M distribution pool).
// SOURCE OF TRUTH: contracts/protocol_rewards/src/main.nr `year_emission_bps`.
// The Noir/TS boundary prevents a shared source -- keep these two in sync.
const YEAR_SPLITS_BPS = [1300, 1200, 1100, 1000, 1000, 1000, 900, 900, 800, 800];

// EXACT mirror of the contract's epoch_emission_target: every epoch in a year
// emits floor(floor(pool * bps / 10000) / 12). No remainder-spreading — the
// contract leaves the flooring dust unminted by design (integer-floor model),
// so the sim must too or the two layers drift within each year.
function buildEmissionSchedule(): number[] {
  const schedule: number[] = [];
  for (let year = 0; year < REWARD_YEARS; year++) {
    const yearly = Math.floor((REWARD_DISTRIBUTION_POOL * YEAR_SPLITS_BPS[year]) / 10_000);
    const perEpoch = Math.floor(yearly / EPOCHS_PER_YEAR);
    for (let month = 0; month < EPOCHS_PER_YEAR; month++) {
      schedule.push(perEpoch);
    }
  }
  return schedule;
}

// Exported for the rewardsEmissionParity Vitest guard only.
export const REWARD_EMISSION_SCHEDULE = buildEmissionSchedule();

// ── Types ────────────────────────────────────────────────────────────────────

interface SimFundState {
  totalDeposits: number;
  totalInDefi: number;
  totalAllocated: number;
  fsftTotalSupply: number;
  lastAssetSalePrice: number;
  lastFsftMinted: number;
  tokenPriceBps: number;
  isPaused: boolean;
  investorCount: number;
  // Phase 1.1: cumulative on-chain rent income (mirrors HousingFund.record_rent).
  rentIncome: number;
  rentByProperty: Record<number, number>;
  // Phase 1.1 step 3: Return on Rent in basis points (mirrors HousingFund.ror_bps).
  // Rent = ROR × acquisition value; this is the real capped-return parameter.
  rorBps: number;
  parkedAllocationBps: number;
  parkedMinBps: number;
  parkedMaxBps: number;
}

interface SimAccountState {
  eurBalance: number;
  fsftBalance: number;
  protocolTokenBalance: number;
  kycVerified: boolean;
  investorRole: boolean;
  depositedAmount: number;
  lockedEur: number;
  lockedFsft: number;
  fsftVotingAttested: boolean;
  fsftRewardsAttested: boolean;
  // Phase 1.1 step 3: per-holder rent taken as fiat vs reinvested (the
  // withdraw-vs-reinvest ledger). Optional so existing account literals need no
  // change; read with `?? 0`. claimable = earned - withdrawn - reinvested.
  rentWithdrawn?: number;
  rentReinvested?: number;
  // J1/J2 journey roles. Optional so existing account literals need no change;
  // read with `?? false`. Mirrors KYCVerifier.property_owner_role/council_role.
  propertyOwnerRole?: boolean;
  councilRole?: boolean;
  // S6: individual deposits ("lots"), newest last. Live withdrawals consume a
  // whole DepositNote, so the sim mirrors that shape: the withdraw UI offers
  // whole lots, never a free amount. Optional for pre-existing/seeded accounts;
  // simGetDepositLots migrates depositedAmount into one lot on first read.
  depositLots?: number[];
}

/** J1/J2: a property listing in the pre-proposal onboarding + council stage.
 *  Mirrors Governance's listing storage: statuses are the contract's nonzero
 *  codes, quality score is the floor average of council scores. */
export interface SimListing {
  id: number;
  /** The owner's own name for the home. Simulation only: the contracts store
   *  no titles, so live listings come without one. */
  title?: string;
  proposer: string;
  askEur: number;
  /** Appraiser-attested MONTHLY market rent (EUR) — the J3 baseline anchor. */
  marketRentRefEur: number;
  dossierHash: string;
  status: number; // 1=submitted, 2=council approved, 3=proposed, 4=rejected
  approvals: number;
  scoreSum: number;
  approvedBy: string[];
  proposalId?: number;
  createdAt: number;
}

export interface SimProposal {
  id: number;
  title: string;
  description: string;
  descHash: string;
  amount: number;
  yesVotes: number;
  noVotes: number;
  status: number; // 0=active, 1=passed, 2=failed, 3=executed
  deadline: number;
  createdAt: number;
  proposer: string;
  votedBy: string[];
  quorumRequired: number;
  distributionOpened: boolean;
  distributionAmount: number;
  distributionSnapshotDeposits: number;
  distributionClaimed: number;
  claimedBy: string[];
  /** On-chain affordability covenant (W1). Mirrors the value a proposer sets via
   *  Governance.set_proposal_covenant; surfaced as a real (sim) covenant. */
  covenant?: {
    isSet: boolean;
    rentCeilingBps: number;
    lockYears: number;
  };
}

export interface SimVotingEligibility {
  investorRole: boolean;
  hasDepositTicket: boolean;
  hasFsftExposure: boolean;
  hasFsftVotingAttestation: boolean;
  privateFsftProofMode: "none" | "aztec-private-proven";
  canVote: boolean;
  reason: string;
}

export interface SimDexOrder {
  id: number;
  side: "buy" | "sell";
  owner: string;
  amount: number;
  remaining: number;
  priceEur: number;
  status: "open" | "partial" | "filled" | "cancelled" | "expired";
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
  reservedEurRemaining: number;
  reservedFsftRemaining: number;
}

export interface SimDexTrade {
  id: number;
  buyOrderId: number;
  sellOrderId: number;
  buyer: string;
  seller: string;
  amount: number;
  priceEur: number;
  executedAt: number;
}

interface SimDexState {
  nextOrderId: number;
  nextTradeId: number;
  orders: SimDexOrder[];
  trades: SimDexTrade[];
}

interface SimRewardsState {
  totalClaimed: number;
  lastClaimedEpochByAddress: Record<string, number>;
  voteParticipantsByEpoch: Record<number, Record<string, true>>;
}

interface SimRewardsEligibility {
  investorRole: boolean;
  depositBucketEligible: boolean;
  fsftBucketEligible: boolean;
  governanceBucketHint: string;
  fsftRewardsAttested: boolean;
  fsftProofMode: "none" | "aztec-private-proven";
  canClaimNow: boolean;
  nextSteps: string[];
}

export interface SimState {
  fund: SimFundState;
  accounts: Record<string, SimAccountState>;
  proposals: SimProposal[];
  nextProposalId: number;
  dex: SimDexState;
  rewards: SimRewardsState;
  // J1/J2: optional so a pre-existing in-memory state lazily initializes.
  listings?: SimListing[];
  nextListingId?: number;
  // J4: funding queue of PASSED listing-backed proposal ids, appended at
  // finalize and drained by simMatchNext — mirrors Governance.fq_* + the
  // head-advance (settled entries are pruned once matched past). Optional for
  // lazy init like listings.
  fundingQueue?: number[];
  // J4: acquisition value recorded at the ask when a proposal is matched —
  // mirrors HousingFund.acquisition_value_by_property (property_id ==
  // proposal_id by convention).
  acquisitionByProperty?: Record<number, number>;
  // W1c: covenant terms pulled into the fund at funding time — mirrors
  // HousingFund.c_covenant_set / c_rent_ceiling_bps / c_lock_years. Rent
  // ceiling enforcement in simRecordRent only engages once synced, exactly
  // like record_rent on-chain (unsynced covenant = no enforcement).
  covenantSyncedByProperty?: Record<number, { rentCeilingBps: number; lockYears: number }>;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function votingWindowSeconds(): number {
  const mins = Number(process.env.GOVERNANCE_VOTING_WINDOW_MINUTES ?? "5");
  if (!Number.isFinite(mins) || mins <= 0) return 5 * 60;
  return Math.max(60, Math.floor(mins * 60));
}

function quorumVotes(): number {
  const q = Number(process.env.GOVERNANCE_MIN_QUORUM_VOTES ?? "2");
  if (!Number.isFinite(q) || q <= 0) return 2;
  return Math.floor(q);
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function dexOrderTtlSeconds(): number {
  const ttl = Number(process.env.DEX_ORDER_TTL_SECONDS ?? "");
  if (!Number.isFinite(ttl) || ttl <= 0) return DEX_DEFAULT_TTL_SECONDS;
  return Math.max(60, Math.floor(ttl));
}

function roundTo4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function ceilCurrency(value: number): number {
  return Math.ceil(value * 100) / 100;
}

function currentRewardEpoch(): number {
  const diff = Date.now() - REWARD_START_MS;
  if (diff < 0) return 0;
  return Math.min(TOTAL_REWARD_EPOCHS, Math.floor(diff / EPOCH_MS));
}

function rewardEpochStartMs(epoch: number): number {
  return REWARD_START_MS + epoch * EPOCH_MS;
}

function getReferenceFsftPriceEur(state: SimState): number {
  // DEX reference = the LAST ISSUANCE price (the token price shares were last
  // issued/distributed at), NOT current NAV-per-share. This mirrors the live
  // contract's last_token_price_bps and the "Last issuance reference price"
  // label (CLAUDE.md "Truth before polish"): resting orders are bounded around
  // the issuance price, not around live NAV. Using NAV/share here produced a
  // reference (~€225) wildly out of line with the order book (~€1).
  const issueRef = state.fund.tokenPriceBps > 0 ? state.fund.tokenPriceBps / 10_000 : 1;
  return roundTo4(issueRef || 1);
}

function allowedPriceBand(price: number): { min: number; max: number } {
  const delta = (price * DEX_PRICE_BAND_BPS) / 10_000;
  return {
    min: roundTo4(Math.max(0.0001, price - delta)),
    max: roundTo4(price + delta),
  };
}

function inPriceBand(price: number, min: number, max: number): boolean {
  return price >= min && price <= max;
}

function getTotalDepositsForRewards(state: SimState): number {
  return Object.values(state.accounts).reduce((acc, a) => acc + Math.max(0, a.depositedAmount), 0);
}

function getFsftRewardsHolderCount(state: SimState): number {
  return Object.values(state.accounts).filter((a) => a.fsftRewardsAttested && a.fsftBalance > 0).length;
}

function getVoteParticipantsForEpoch(state: SimState, epoch: number): string[] {
  return Object.keys(state.rewards.voteParticipantsByEpoch[epoch] ?? {});
}

function markVoteParticipation(state: SimState, address: string): void {
  const epoch = Math.min(TOTAL_REWARD_EPOCHS - 1, currentRewardEpoch());
  if (epoch < 0 || epoch >= TOTAL_REWARD_EPOCHS) return;
  if (!state.rewards.voteParticipantsByEpoch[epoch]) {
    state.rewards.voteParticipantsByEpoch[epoch] = {};
  }
  state.rewards.voteParticipantsByEpoch[epoch][address] = true;
}

function recalcInvestorCount(state: SimState): void {
  state.fund.investorCount = Object.values(state.accounts).filter((a) => a.depositedAmount > 0).length;
}

// ── State ─────────────────────────────────────────────────────────────────────

/** Seeded votes stay open for a day, as long as a visitor's demo is kept. The
 *  short env window is meant for proposals people create. The guided demo's "Close the vote now" shortcut ends them on demand. */
const SEEDED_VOTING_WINDOW_SECONDS = 24 * 60 * 60;

/** Stand-in address for the fund as deed owner (live: the HousingFund contract). */
export const SIM_HOUSING_FUND_ADDRESS =
  "0x2000000000000000000000000000000000000000000000000000000000000001";

function createInitialState(): SimState {
  const accounts: Record<string, SimAccountState> = {};
  const now = nowSeconds();
  const deadline = now + SEEDED_VOTING_WINDOW_SECONDS;

  accounts[SIM_ACCOUNTS[0].address] = {
    eurBalance: 150_000,
    fsftBalance: 0,
    protocolTokenBalance: 0,
    kycVerified: true,
    investorRole: true,
    depositedAmount: 500_000,
    lockedEur: 0,
    lockedFsft: 0,
    fsftVotingAttested: false,
    fsftRewardsAttested: false,
  };
  accounts[SIM_ACCOUNTS[1].address] = {
    eurBalance: 42_000,
    fsftBalance: 18_000,
    protocolTokenBalance: 1_200,
    kycVerified: true,
    investorRole: true,
    depositedAmount: 120_000,
    lockedEur: 0,
    lockedFsft: 0,
    fsftVotingAttested: true,
    fsftRewardsAttested: true,
  };
  accounts[SIM_ACCOUNTS[2].address] = {
    eurBalance: 35_000,
    fsftBalance: 12_000,
    protocolTokenBalance: 300,
    kycVerified: true,
    investorRole: true,
    depositedAmount: 80_000,
    lockedEur: 0,
    lockedFsft: 350,
    fsftVotingAttested: true,
    fsftRewardsAttested: false,
    councilRole: true,
  };
  accounts[SIM_ACCOUNTS[3].address] = {
    eurBalance: 25_000,
    fsftBalance: 0,
    protocolTokenBalance: 0,
    kycVerified: true,
    investorRole: true,
    depositedAmount: 0,
    lockedEur: 505,
    lockedFsft: 0,
    fsftVotingAttested: false,
    fsftRewardsAttested: false,
    propertyOwnerRole: true,
  };
  accounts[SIM_ACCOUNTS[4].address] = {
    eurBalance: 15_000,
    fsftBalance: 0,
    protocolTokenBalance: 0,
    kycVerified: false,
    investorRole: false,
    depositedAmount: 0,
    lockedEur: 0,
    lockedFsft: 0,
    fsftVotingAttested: false,
    fsftRewardsAttested: false,
  };

  return {
    fund: {
      totalDeposits: 700_000,
      totalInDefi: 210_000,
      // Consistent with how shares are issued: €30,000 already spent on a home
      // minted 30,000 shares at €1 (18,000 + 12,000 held by test1/test2).
      totalAllocated: 30_000,
      fsftTotalSupply: 30_000,
      lastAssetSalePrice: 30_000,
      lastFsftMinted: 30_000,
      tokenPriceBps: 10_000,
      isPaused: false,
      investorCount: 3,
      rentIncome: 0,
      rentByProperty: {},
      rorBps: 300, // demo Return on Rent: 3% of acquisition value, paid monthly
      parkedAllocationBps: 3000,
      parkedMinBps: 2000,
      parkedMaxBps: 5000,
    },
    accounts,
    proposals: [
      {
        id: 0,
        // Matches the Maashaven dossier (projectDossier.ts) by both id and title
        // slug, so the featured-project story is coherent in simulation too —
        // not just on the live demo network (whose seed script titles it the same).
        title: "Maashaven Wonen — Rotterdam",
        description: "Twenty homes in the south of Rotterdam for people like nurses, teachers and bus drivers. The rent would stay capped for twenty years.",
        descHash: "0x6d616173686176656e5f776f6e656e5f726f7474657264616d00000000000000",
        amount: 210_000,
        yesVotes: 1,
        noVotes: 0,
        status: 0,
        deadline,
        createdAt: now - 60,
        proposer: SIM_ACCOUNTS[0].address,
        votedBy: [SIM_ACCOUNTS[1].address],
        quorumRequired: quorumVotes(),
        distributionOpened: false,
        distributionAmount: 0,
        distributionSnapshotDeposits: 0,
        distributionClaimed: 0,
        claimedBy: [],
        // Maashaven was approved under a 3.5%/yr rent ceiling, 20-year lock,
        // The on-chain covenant the fund enforces in record_rent (rent ceiling +
        // lock). Affordability is enforced by rejecting rent above the ceiling.
        covenant: { isSet: true, rentCeilingBps: 350, lockYears: 20 },
      },
      {
        id: 1,
        title: "Warmer flats — Rotterdam",
        description: "New insulation and windows for a block of older flats, so the people living there spend less on heating.",
        descHash: "0x726f7474657264616d5f72656675726269736800000000000000000000000000",
        amount: 95_000,
        yesVotes: 1,
        noVotes: 1,
        status: 0,
        deadline,
        createdAt: now - 45,
        proposer: SIM_ACCOUNTS[1].address,
        votedBy: [SIM_ACCOUNTS[1].address, SIM_ACCOUNTS[2].address],
        quorumRequired: quorumVotes(),
        distributionOpened: false,
        distributionAmount: 0,
        distributionSnapshotDeposits: 0,
        distributionClaimed: 0,
        claimedBy: [],
      },
      {
        id: 2,
        title: "Two family homes — The Hague",
        description: "Two houses with a garden, sold together by the same owner. The families who rent them now could stay.",
        descHash: "0x68616775655f66616d696c795f686f6d65730000000000000000000000000000",
        amount: 175_000,
        yesVotes: 0,
        noVotes: 1,
        status: 0,
        deadline,
        createdAt: now - 30,
        proposer: SIM_ACCOUNTS[2].address,
        votedBy: [SIM_ACCOUNTS[3].address],
        quorumRequired: quorumVotes(),
        distributionOpened: false,
        distributionAmount: 0,
        distributionSnapshotDeposits: 0,
        distributionClaimed: 0,
        claimedBy: [],
      },
      {
        // The home the seeded €30,000 "committed" and 30,000 shares stand for:
        // funded earlier, payout fully collected pro-rata to deposits at the
        // time (test1 €120k → 18,000, test2 €80k → 12,000 of €200k).
        id: 3,
        title: "Family homes — Utrecht",
        description: "Two small family homes near a primary school. The fund bought them before this demo began.",
        descHash: "0x7574726563687400000000000000000000000000000000000000000000000000",
        amount: 30_000,
        yesVotes: 2,
        noVotes: 0,
        status: 3,
        deadline: now - 7 * 24 * 60 * 60,
        createdAt: now - 14 * 24 * 60 * 60,
        proposer: SIM_ACCOUNTS[1].address,
        votedBy: [SIM_ACCOUNTS[1].address, SIM_ACCOUNTS[2].address],
        quorumRequired: quorumVotes(),
        distributionOpened: true,
        distributionAmount: 30_000,
        distributionSnapshotDeposits: 200_000,
        distributionClaimed: 30_000,
        claimedBy: [SIM_ACCOUNTS[1].address, SIM_ACCOUNTS[2].address],
        covenant: { isSet: true, rentCeilingBps: 350, lockYears: 20 },
      },
    ],
    nextProposalId: 4,
    acquisitionByProperty: { 3: 30_000 },
    // The Utrecht rent promise is already in force, like any bought home's.
    covenantSyncedByProperty: { 3: { rentCeilingBps: 350, lockYears: 20 } },
    // One home waits for the housing council, so its story has something to review.
    listings: [
      {
        id: COUNCIL_LISTING_ID,
        title: "Corner house — Dordrecht",
        proposer: SIM_ACCOUNTS[1].address,
        askEur: 165_000,
        marketRentRefEur: 1_050,
        dossierHash: "0x636f726e65725f686f7573655f646f72647265636874000000000000000000",
        status: 1,
        approvals: 0,
        scoreSum: 0,
        approvedBy: [],
        createdAt: now - 20,
      },
    ],
    nextListingId: COUNCIL_LISTING_ID + 1,
    dex: {
      nextOrderId: 3,
      nextTradeId: 2,
      orders: [
        {
          id: 2,
          side: "sell",
          owner: SIM_ACCOUNTS[2].address,
          amount: 350,
          remaining: 350,
          priceEur: 1.02,
          status: "open",
          createdAt: now - 180,
          updatedAt: now - 180,
          expiresAt: now + dexOrderTtlSeconds(),
          reservedEurRemaining: 0,
          reservedFsftRemaining: 350,
        },
        {
          id: 1,
          side: "buy",
          owner: SIM_ACCOUNTS[3].address,
          amount: 500,
          remaining: 500,
          priceEur: 1.01,
          status: "open",
          createdAt: now - 210,
          updatedAt: now - 210,
          expiresAt: now + dexOrderTtlSeconds(),
          reservedEurRemaining: 505,
          reservedFsftRemaining: 0,
        },
      ],
      trades: [
        {
          id: 1,
          buyOrderId: 101,
          sellOrderId: 102,
          buyer: SIM_ACCOUNTS[1].address,
          seller: SIM_ACCOUNTS[2].address,
          amount: 120,
          priceEur: 1.02,
          executedAt: now - 120,
        },
      ],
    },
    rewards: {
      totalClaimed: 15_000,
      lastClaimedEpochByAddress: {
        [SIM_ACCOUNTS[1].address]: 0,
      },
      voteParticipantsByEpoch: {
        0: {
          [SIM_ACCOUNTS[1].address]: true,
          [SIM_ACCOUNTS[2].address]: true,
        },
        1: {
          [SIM_ACCOUNTS[1].address]: true,
        },
      },
    },
  };
}

interface StateScope {
  state: SimState;
}

const requestScope = new AsyncLocalStorage<StateScope>();
/** Used outside a request only, i.e. by the unit tests. */
let processScope: StateScope | null = null;

function currentScope(): StateScope {
  return requestScope.getStore() ?? (processScope ??= { state: createInitialState() });
}

function getState(): SimState {
  return currentScope().state;
}

/** Run `fn` against one visitor's state (null = a new visitor) and return the
 *  state it leaves behind. */
export async function runWithSimState<T>(
  state: SimState | null,
  fn: () => Promise<T>
): Promise<{ result: T; state: SimState }> {
  const scope: StateScope = { state: state ?? createInitialState() };
  const result = await requestScope.run(scope, fn);
  return { result, state: scope.state };
}

/** Shallow check on a state that came back from a visitor's browser. */
export function isSimState(value: unknown): value is SimState {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Partial<SimState>;
  return (
    typeof s.fund === "object" && s.fund !== null &&
    typeof s.accounts === "object" && s.accounts !== null &&
    Array.isArray(s.proposals) &&
    typeof s.dex === "object" && s.dex !== null &&
    typeof s.rewards === "object" && s.rewards !== null
  );
}

function getOrCreateAccount(address: string): SimAccountState {
  const s = getState();
  // Own keys only: the address comes from the request, and "__proto__" would
  // otherwise return (and then mutate) the prototype every visitor shares.
  if (!Object.hasOwn(s.accounts, address)) {
    s.accounts[address] = {
      eurBalance: 25_000,
      fsftBalance: 0,
      protocolTokenBalance: 0,
      kycVerified: true,
      investorRole: true,
      depositedAmount: 0,
      lockedEur: 0,
      lockedFsft: 0,
      fsftVotingAttested: false,
      fsftRewardsAttested: false,
    };
  }
  return s.accounts[address];
}

// ── Eligibility / Attestations ──────────────────────────────────────────────

export function simGetVotingEligibility(address: string): SimVotingEligibility {
  const acct = getOrCreateAccount(address);
  const hasDepositTicket = acct.depositedAmount > 0;
  const hasFsftExposure = acct.fsftBalance > 0 || acct.fsftVotingAttested;
  const canVote = acct.investorRole && (hasDepositTicket || hasFsftExposure);
  const privateFsftProofMode = acct.fsftVotingAttested ? "aztec-private-proven" : "none";

  if (!acct.investorRole) {
    return {
      investorRole: false,
      hasDepositTicket,
      hasFsftExposure,
      hasFsftVotingAttestation: acct.fsftVotingAttested,
      privateFsftProofMode,
      canVote: false,
      reason: "Only members can vote. Become a member first.",
    };
  }
  if (canVote) {
    return {
      investorRole: true,
      hasDepositTicket,
      hasFsftExposure,
      hasFsftVotingAttestation: acct.fsftVotingAttested,
      privateFsftProofMode,
      canVote: true,
      reason: "Eligible to vote.",
    };
  }
  return {
    investorRole: true,
    hasDepositTicket,
    hasFsftExposure,
    hasFsftVotingAttestation: acct.fsftVotingAttested,
    privateFsftProofMode,
    canVote: false,
    reason: "Only people with money in the fund can vote. Put something in first.",
  };
}

export function simAttestFsftForVoting(address: string): { success: boolean; error?: string } {
  const acct = getOrCreateAccount(address);
  if (!acct.investorRole) return { success: false, error: "Become a member of the fund first." };
  if (acct.fsftBalance <= 0) return { success: false, error: "You don't have any shares yet." };
  acct.fsftVotingAttested = true;
  return { success: true };
}

export function simAttestFsftForRewards(address: string): { success: boolean; error?: string } {
  const acct = getOrCreateAccount(address);
  if (!acct.investorRole) return { success: false, error: "Become a member of the fund first." };
  if (acct.fsftBalance <= 0) return { success: false, error: "You don't have any shares yet." };
  acct.fsftRewardsAttested = true;
  return { success: true };
}

// ── Fund stats ────────────────────────────────────────────────────────────────

export function simGetFundStats() {
  const { fund } = getState();
  // NAV = pooled CAPITAL only. Rent is surfaced separately as totalRentIncome.
  const navEur = Math.max(0, fund.totalDeposits);
  const available = Math.max(0, fund.totalDeposits - fund.totalInDefi - fund.totalAllocated);

  return {
    totalDeposits: fund.totalDeposits,
    totalInDefi: fund.totalInDefi,
    totalAllocated: fund.totalAllocated,
    available,
    fsftTotalSupply: fund.fsftTotalSupply,
    totalSupply: fund.fsftTotalSupply,
    lastAssetSalePrice: fund.lastAssetSalePrice,
    lastFsftMinted: fund.lastFsftMinted,
    tokenPriceBps: fund.tokenPriceBps,
    isPaused: fund.isPaused,
    investorCount: fund.investorCount,
    totalRentIncome: fund.rentIncome,
    rorBps: fund.rorBps,
    navEur,
    sharePriceEur: sharePriceFromBps(fund.tokenPriceBps),
    parkedAllocationBps: fund.parkedAllocationBps,
    parkedMinBps: fund.parkedMinBps,
    parkedMaxBps: fund.parkedMaxBps,
    source: "simulation" as const,
  };
}

/**
 * Phase 1.1: record collected rent for a property -- mirrors
 * HousingFund.record_rent. Accrues to the lifetime + per-property rent income
 * that forms the SEPARATE claimable rent-earnings pool (NOT NAV — rent is income
 * on top of capital, per CLAUDE.md). No simulated yield: rent is posted, never
 * fabricated.
 */
export function simRecordRent(
  propertyId: number,
  amount: number,
): { success: boolean; error?: string } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { success: false, error: "rent amount must be positive" };
  }
  const s = getState();
  if (s.fund.isPaused) return { success: false, error: "fund is paused" };
  // W1c: enforce the affordability covenant ceiling, mirroring record_rent's
  // contract-identical integer floor math (acq * ceiling_bps / 10000 / 12,
  // floored at each division). Engages only for synced covenants with a known
  // acquisition value, exactly like the contract.
  const synced = s.covenantSyncedByProperty?.[propertyId];
  const acq = s.acquisitionByProperty?.[propertyId] ?? 0;
  if (synced && acq > 0) {
    const monthlyCap = Math.floor(Math.floor((acq * synced.rentCeilingBps) / 10000) / 12);
    if (amount > monthlyCap) {
      return {
        success: false,
        error: `Rent exceeds the affordability covenant ceiling — this property is capped at €${monthlyCap.toLocaleString()}/month (${(synced.rentCeilingBps / 100).toFixed(2)}%/yr of its €${acq.toLocaleString()} acquisition value).`,
      };
    }
  }
  s.fund.rentIncome += amount;
  s.fund.rentByProperty[propertyId] = (s.fund.rentByProperty[propertyId] ?? 0) + amount;
  return { success: true };
}

/**
 * W1c: pull a proposal's covenant terms into the fund — mirrors
 * HousingFund.sync_proposal_covenant (permissionless, idempotent, reverts on
 * covenant-less proposals). property_id == proposal_id by convention. On-chain
 * this happens inside match_next at funding time (9d1b219) and via the admin
 * execute API step for legacy proposals.
 */
export function simSyncProposalCovenant(proposalId: number): { success: boolean; error?: string } {
  const s = getState();
  const proposal = s.proposals.find((p) => p.id === proposalId);
  if (!proposal) return { success: false, error: "Proposal not found" };
  if (!proposal.covenant?.isSet) return { success: false, error: "Proposal has no covenant" };
  if (!s.covenantSyncedByProperty) s.covenantSyncedByProperty = {};
  s.covenantSyncedByProperty[proposalId] = {
    rentCeilingBps: proposal.covenant.rentCeilingBps,
    lockYears: proposal.covenant.lockYears,
  };
  return { success: true };
}

/** W1c/J4: the enforced rent status for a property — mirrors the fund's
 *  get_property_covenant + get_acquisition_value read pair. */
export function simGetPropertyRentPolicy(propertyId: number): {
  covenantSynced: boolean;
  rentCeilingBps: number;
  lockYears: number;
  acquisitionValue: number;
  maxMonthlyRent: number | null;
} {
  const s = getState();
  const synced = s.covenantSyncedByProperty?.[propertyId];
  const acq = s.acquisitionByProperty?.[propertyId] ?? 0;
  return {
    covenantSynced: Boolean(synced),
    rentCeilingBps: synced?.rentCeilingBps ?? 0,
    lockYears: synced?.lockYears ?? 0,
    acquisitionValue: acq,
    maxMonthlyRent:
      synced && acq > 0 ? Math.floor(Math.floor((acq * synced.rentCeilingBps) / 10000) / 12) : null,
  };
}

/** Admin/keeper acquisition override — mirrors HousingFund.set_acquisition_value.
 *  Matched properties already carry acquisition = ask (simMatchNext); this
 *  explicitly overwrites it, like the on-chain admin call. */
export function simSetAcquisitionValue(propertyId: number, value: number): { success: boolean; error?: string } {
  if (!Number.isInteger(propertyId) || propertyId < 0 || !Number.isFinite(value) || value < 0) {
    return { success: false, error: "propertyId and a non-negative value are required" };
  }
  const s = getState();
  if (!s.acquisitionByProperty) s.acquisitionByProperty = {};
  s.acquisitionByProperty[propertyId] = value;
  return { success: true };
}

/** A holder's currently-claimable (unclaimed) rent = earned - withdrawn - reinvested. */
function simClaimableRent(s: SimState, acct: SimAccountState): number {
  const earned =
    s.fund.fsftTotalSupply > 0
      ? Math.round((s.fund.rentIncome * acct.fsftBalance) / s.fund.fsftTotalSupply)
      : 0;
  return Math.max(0, earned - (acct.rentWithdrawn ?? 0) - (acct.rentReinvested ?? 0));
}

/**
 * Phase 1.1 step 3: WITHDRAW claimable rent as fiat (mirrors HousingFund.claim_rent).
 * Moves the holder's unclaimed pooled rent share to their EUR wallet and records
 * it on the withdraw side of the ledger. No fabrication: bounded by earned rent.
 */
export function simClaimRent(address: string): { success: boolean; error?: string; claimed?: number } {
  const s = getState();
  if (s.fund.isPaused) return { success: false, error: "The fund is closed for a moment." };
  const acct = getOrCreateAccount(address);
  const claimable = simClaimableRent(s, acct);
  if (claimable <= 0) return { success: false, error: "There is no rent waiting for you." };
  acct.eurBalance += claimable;
  acct.rentWithdrawn = (acct.rentWithdrawn ?? 0) + claimable;
  return { success: true, claimed: claimable };
}

/**
 * Phase 1.1 step 3: REINVEST claimable rent (mirrors HousingFund.reinvest_rent).
 * The rent re-enters the fund via the usual deposit route -- it becomes fresh
 * capital (NAV grows) and is recorded on the reinvest side of the ledger. The
 * EUR stays in the fund; this is the "put it back in the fund" path.
 */
export function simReinvestRent(address: string): { success: boolean; error?: string; reinvested?: number } {
  const s = getState();
  if (s.fund.isPaused) return { success: false, error: "The fund is closed for a moment." };
  const acct = getOrCreateAccount(address);
  if (!acct.investorRole) return { success: false, error: "Become a member of the fund first." };
  const claimable = simClaimableRent(s, acct);
  if (claimable <= 0) return { success: false, error: "There is no rent waiting for you." };
  acct.depositedAmount += claimable;
  // S6: reinvested rent re-enters as its own deposit lot (mirrors the on-chain
  // path, where reinvest_rent appends a new deposit record/note).
  acct.depositLots = [...depositLotsOf(acct), claimable];
  s.fund.totalDeposits += claimable;
  acct.rentReinvested = (acct.rentReinvested ?? 0) + claimable;
  // Keep the parked-capital allocation consistent with simDeposit.
  const targetInDefi = Math.floor((s.fund.totalDeposits * s.fund.parkedAllocationBps) / 10_000);
  s.fund.totalInDefi = Math.min(targetInDefi, Math.max(0, s.fund.totalDeposits - s.fund.totalAllocated));
  recalcInvestorCount(s);
  return { success: true, reinvested: claimable };
}

/**
 * Phase 1.1 step 3: set the Return on Rent (mirrors HousingFund.set_ror_bps).
 * Acquisition value is per-property on-chain but not tracked in the sim fund
 * (the dossier worked example uses a modelled acquisition), so only ROR is set.
 */
export function simSetRorConfig(rorBps: number): { success: boolean; error?: string } {
  if (!Number.isFinite(rorBps) || rorBps < 0 || rorBps > 10000) {
    return { success: false, error: "ror bps out of range" };
  }
  getState().fund.rorBps = Math.floor(rorBps);
  return { success: true };
}

// ── Portfolio ─────────────────────────────────────────────────────────────────

export function simGetPortfolio(address: string) {
  const acct = getOrCreateAccount(address);
  const { fund } = getState();
  const eligibility = simGetVotingEligibility(address);
  const sharePercent = fund.fsftTotalSupply > 0 ? (acct.fsftBalance / fund.fsftTotalSupply) * 100 : 0;
  // NAV = pooled CAPITAL only; rent does NOT inflate share value (CLAUDE.md).
  // Shares are valued at purchase price (lib/shareValue.ts).
  const navEur = Math.max(0, fund.totalDeposits);
  const sharePriceEur = sharePriceFromBps(fund.tokenPriceBps);
  // The holder's pooled pro-rata slice of REAL rent income — a SEPARATE claimable
  // earnings stream (withdraw or reinvest), not part of NAV. No fake APY. This is
  // lifetime EARNED; claimable nets out what they already withdrew/reinvested.
  const rentEarned =
    fund.fsftTotalSupply > 0
      ? Math.round((fund.rentIncome * acct.fsftBalance) / fund.fsftTotalSupply)
      : 0;
  const rentWithdrawn = acct.rentWithdrawn ?? 0;
  const rentReinvested = acct.rentReinvested ?? 0;
  const rentClaimable = Math.max(0, rentEarned - rentWithdrawn - rentReinvested);
  const rewards = simGetRewardsStatus(address);

  return {
    balance: acct.fsftBalance,
    eurBalance: acct.eurBalance,
    depositedAmount: acct.depositedAmount,
    totalFundDeposits: fund.totalDeposits,
    totalInDefi: fund.totalInDefi,
    totalAllocated: fund.totalAllocated,
    available: Math.max(0, fund.totalDeposits - fund.totalInDefi - fund.totalAllocated),
    totalSupply: fund.fsftTotalSupply,
    sharePercent: Math.round(sharePercent * 100) / 100,
    // estimatedYield = lifetime EARNED rent (unchanged semantics). The actionable
    // unclaimed figure is rentClaimable; the ledger is rentWithdrawn/reinvested.
    estimatedYield: rentEarned,
    rentEarned,
    rentClaimable,
    rentWithdrawn,
    rentReinvested,
    tokenPriceBps: fund.tokenPriceBps,
    sharePriceEur,
    shareValueEur: shareValueAtPurchase(acct.fsftBalance, sharePriceEur),
    navEur,
    totalRentIncome: fund.rentIncome,
    lastAssetSalePrice: fund.lastAssetSalePrice,
    lastFsftMinted: fund.lastFsftMinted,
    protocolTokenBalance: acct.protocolTokenBalance,
    protocolTokenSymbol: REWARD_TOKEN_SYMBOL,
    rewardsClaimable: rewards.claimable,
    canTradeDex: acct.investorRole,
    rewardsEligible: acct.investorRole && (acct.depositedAmount > 0 || acct.fsftBalance > 0 || acct.fsftRewardsAttested),
    governanceEligibility: eligibility,
    lockedEur: acct.lockedEur,
    lockedFsft: acct.lockedFsft,
    source: "simulation" as const,
  };
}

// ── Deposit / Withdraw ────────────────────────────────────────────────────────

export function simDeposit(address: string, amount: number): { success: boolean; error?: string } {
  const s = getState();
  const acct = getOrCreateAccount(address);

  if (s.fund.isPaused) return { success: false, error: "The fund is closed for a moment." };
  if (amount <= 0) return { success: false, error: "Fill in an amount above zero." };
  if (acct.eurBalance - acct.lockedEur < amount) return { success: false, error: "You don't have that much money." };
  if (!acct.investorRole) return { success: false, error: "Become a member of the fund first." };

  acct.eurBalance -= amount;
  acct.depositedAmount += amount;
  acct.depositLots = [...depositLotsOf(acct), amount];
  s.fund.totalDeposits += amount;

  const targetInDefi = Math.floor((s.fund.totalDeposits * s.fund.parkedAllocationBps) / 10_000);
  s.fund.totalInDefi = Math.min(targetInDefi, Math.max(0, s.fund.totalDeposits - s.fund.totalAllocated));

  recalcInvestorCount(s);
  return { success: true };
}

/** S6: an account's deposit lots, migrating legacy/seeded aggregate-only
 *  accounts (whole balance = one lot) on first read. */
function depositLotsOf(acct: SimAccountState): number[] {
  if (acct.depositLots === undefined) {
    acct.depositLots = acct.depositedAmount > 0 ? [acct.depositedAmount] : [];
  }
  return acct.depositLots;
}

export function simGetDepositLots(address: string): number[] {
  return [...depositLotsOf(getOrCreateAccount(address))];
}

export function simWithdraw(address: string, amount: number): { success: boolean; error?: string } {
  const s = getState();
  const acct = getOrCreateAccount(address);

  if (s.fund.isPaused) return { success: false, error: "The fund is closed for a moment." };
  if (amount <= 0) return { success: false, error: "Fill in an amount above zero." };
  if (acct.depositedAmount < amount) return { success: false, error: "You haven't put that much in." };

  // S6 parity with the live whole-note constraint: a withdrawal takes one
  // whole deposit, picked from the lots the UI listed.
  const lots = depositLotsOf(acct);
  const lotIndex = lots.indexOf(amount);
  if (lotIndex === -1) {
    return {
      success: false,
      error: "Pick one of the amounts you put in.",
    };
  }

  const available = s.fund.totalDeposits - s.fund.totalInDefi - s.fund.totalAllocated;
  if (amount > available) return { success: false, error: "The fund doesn't have enough free money for that right now." };

  lots.splice(lotIndex, 1);
  acct.depositedAmount -= amount;
  acct.eurBalance += amount;
  s.fund.totalDeposits -= amount;

  const targetInDefi = Math.floor((s.fund.totalDeposits * s.fund.parkedAllocationBps) / 10_000);
  s.fund.totalInDefi = Math.min(targetInDefi, Math.max(0, s.fund.totalDeposits - s.fund.totalAllocated));

  recalcInvestorCount(s);
  return { success: true };
}

// ── KYC ───────────────────────────────────────────────────────────────────────

export function simGetKYCProfile(address: string): {
  verified: boolean;
  isInvestor: boolean;
  isPropertyOwner: boolean;
  isCouncil: boolean;
  roles: string[];
} {
  const acct = getOrCreateAccount(address);
  const roles: string[] = [];
  if (acct.investorRole) roles.push("investor");
  if (acct.propertyOwnerRole ?? false) roles.push("property owner");
  if (acct.councilRole ?? false) roles.push("council");
  return {
    verified: acct.kycVerified,
    isInvestor: acct.investorRole,
    isPropertyOwner: acct.propertyOwnerRole ?? false,
    isCouncil: acct.councilRole ?? false,
    roles,
  };
}

/** J1/J2: grant a journey role (mirrors KYCVerifier.register_property_owner /
 *  set_council_role — verifier/admin gating is the API route's concern). */
export function simGrantJourneyRole(address: string, role: "property_owner" | "council"): void {
  const acct = getOrCreateAccount(address);
  if (role === "property_owner") acct.propertyOwnerRole = true;
  else acct.councilRole = true;
}

export function simSetKYCVerified(address: string): void {
  const acct = getOrCreateAccount(address);
  acct.kycVerified = true;
  acct.investorRole = true;
  if (acct.eurBalance === 0 && acct.depositedAmount === 0) {
    acct.eurBalance = 25_000;
  }
}

// ── J1/J2: property listings (journey steps 2 + 3a) ─────────────────────────

/** The protocol's affordability baseline (J3): covenant rent ceilings on
 *  listing-backed proposals must sit at least 20% below the appraiser-attested
 *  market rent. Mirrors Governance.AFFORDABILITY_BASELINE_BPS. */
export const AFFORDABILITY_BASELINE_BPS = 2000;

function getListings(s: SimState): SimListing[] {
  if (!s.listings) s.listings = [];
  return s.listings;
}

export function simGetListings(): SimListing[] {
  return getListings(getState());
}

export function simSubmitListing(
  proposerAddress: string,
  askEur: number,
  marketRentRefEur: number,
  dossierHash: string,
  title?: string
): { success: boolean; listing?: SimListing; error?: string } {
  const s = getState();
  const proposer = getOrCreateAccount(proposerAddress);
  if (!(proposer.propertyOwnerRole ?? false)) {
    return { success: false, error: "Only a home owner can offer a home." };
  }
  if (askEur <= 0) return { success: false, error: "Fill in a price above zero." };
  if (marketRentRefEur <= 0) return { success: false, error: "Fill in what a home like this rents for." };
  if (!dossierHash || dossierHash === "0x0") return { success: false, error: "Add the papers of the home first." };

  const id = s.nextListingId ?? 0;
  s.nextListingId = id + 1;
  const listing: SimListing = {
    id,
    title,
    proposer: proposerAddress,
    askEur,
    marketRentRefEur,
    dossierHash,
    status: 1, // LISTING_SUBMITTED
    approvals: 0,
    scoreSum: 0,
    approvedBy: [],
    createdAt: nowSeconds(),
  };
  getListings(s).push(listing);
  return { success: true, listing };
}

export function simCouncilReview(
  councillorAddress: string,
  listingId: number,
  action: "approve" | "reject",
  qualityScore?: number
): { success: boolean; error?: string } {
  const s = getState();
  const councillor = getOrCreateAccount(councillorAddress);
  if (!(councillor.councilRole ?? false)) {
    return { success: false, error: "Only the housing council can do this." };
  }
  const listing = getListings(s).find((l) => l.id === listingId);
  if (!listing) return { success: false, error: "This home isn't on the list." };
  if (listing.status !== 1) return { success: false, error: "The council has already decided on this home." };

  if (action === "reject") {
    listing.status = 4; // LISTING_REJECTED — a single rejection is final
    return { success: true };
  }

  if (qualityScore == null || qualityScore < 0 || qualityScore > 100) {
    return { success: false, error: "Quality score must be 0-100" };
  }
  if (listing.approvedBy.includes(councillorAddress)) {
    return { success: false, error: "You have already approved this home." };
  }
  listing.approvedBy.push(councillorAddress);
  listing.approvals += 1;
  listing.scoreSum += Math.floor(qualityScore);
  // min_council_approvals defaults to 1 on-chain; sim mirrors the default.
  if (listing.approvals >= 1) listing.status = 2; // LISTING_COUNCIL_APPROVED
  return { success: true };
}

export function simCreateProposalFromListing(
  proposerAddress: string,
  listingId: number,
  title: string,
  description: string
): { success: boolean; proposal?: SimProposal; error?: string } {
  const s = getState();
  const listing = getListings(s).find((l) => l.id === listingId);
  if (!listing) return { success: false, error: "This home isn't on the list." };
  if (listing.status !== 2) return { success: false, error: "The housing council hasn't approved this home." };

  // Inherits the ask so proposal and dossier can't drift (contract parity).
  const created = simCreateProposal(proposerAddress, title, description, listing.askEur);
  if (!created.success || !created.proposal) return created;
  listing.status = 3; // LISTING_PROPOSED
  listing.proposalId = created.proposal.id;
  return created;
}

/** W1/J3: attach the affordability covenant to a sim proposal, mirroring
 *  Governance.set_proposal_covenant including the listing-backed baseline
 *  check (integer math, floor at each step, exactly like the contract). */
export function simSetCovenant(
  callerAddress: string,
  proposalId: number,
  rentCeilingBps: number,
  lockYears: number
): { success: boolean; error?: string } {
  const s = getState();
  const proposal = s.proposals.find((p) => p.id === proposalId);
  if (!proposal) return { success: false, error: "Unknown proposal" };
  if (proposal.proposer !== callerAddress) {
    return { success: false, error: "Only the proposer can attach a covenant" };
  }
  if (proposal.status !== 0) return { success: false, error: "The vote on this home is closed." };
  if (proposal.covenant?.isSet) return { success: false, error: "Covenant already set" };
  if (proposal.yesVotes + proposal.noVotes > 0) {
    return { success: false, error: "Covenant must be set before voting begins" };
  }
  if (rentCeilingBps <= 0 || rentCeilingBps > 10000) {
    return { success: false, error: "Rent ceiling out of range" };
  }
  if (lockYears <= 0 || lockYears > 100) return { success: false, error: "Lock years out of range" };

  const listing = getListings(s).find((l) => l.proposalId === proposalId);
  if (listing) {
    const ceilingMonthly = Math.floor(Math.floor((listing.askEur * rentCeilingBps) / 10000) / 12);
    const baselineCap = Math.floor((listing.marketRentRefEur * (10000 - AFFORDABILITY_BASELINE_BPS)) / 10000);
    if (ceilingMonthly > baselineCap) {
      return { success: false, error: "Covenant above affordability baseline" };
    }
  }
  proposal.covenant = { isSet: true, rentCeilingBps, lockYears };
  return { success: true };
}

// ── Governance ────────────────────────────────────────────────────────────────

export function simGetProposals(): SimProposal[] {
  return getState().proposals;
}

export function simCreateProposal(
  proposerAddress: string,
  title: string,
  description: string,
  amount: number
): { success: boolean; proposal?: SimProposal; error?: string } {
  const s = getState();
  const proposer = getOrCreateAccount(proposerAddress);
  if (!proposer.investorRole) {
    return { success: false, error: "Only members can open a vote. Become a member first." };
  }
  if (amount <= 0) return { success: false, error: "Fill in an amount above zero." };

  const id = s.nextProposalId++;
  const proposal: SimProposal = {
    id,
    title,
    description,
    descHash: "0x" + Buffer.from(title).toString("hex").padStart(64, "0").slice(0, 64),
    amount,
    yesVotes: 0,
    noVotes: 0,
    status: 0,
    deadline: nowSeconds() + votingWindowSeconds(),
    createdAt: nowSeconds(),
    proposer: proposerAddress,
    votedBy: [],
    quorumRequired: quorumVotes(),
    distributionOpened: false,
    distributionAmount: 0,
    distributionSnapshotDeposits: 0,
    distributionClaimed: 0,
    claimedBy: [],
  };

  s.proposals.push(proposal);
  return { success: true, proposal };
}

export function simCastVote(
  address: string,
  proposalId: number,
  voteYes: boolean
): { success: boolean; error?: string } {
  const s = getState();
  const eligibility = simGetVotingEligibility(address);
  if (!eligibility.canVote) return { success: false, error: eligibility.reason };

  const proposal = s.proposals.find((p) => p.id === proposalId);
  if (!proposal) return { success: false, error: "Proposal not found" };
  if (proposal.status !== 0) return { success: false, error: "The vote on this home is closed." };
  if (nowSeconds() >= proposal.deadline) return { success: false, error: "The vote on this home has ended." };
  if (proposal.votedBy.includes(address)) return { success: false, error: "You have already voted on this home." };

  proposal.votedBy.push(address);
  if (voteYes) proposal.yesVotes += 1;
  else proposal.noVotes += 1;

  markVoteParticipation(s, address);
  return { success: true };
}

export function simFinalizeProposal(proposalId: number): { success: boolean; error?: string } {
  const proposal = getState().proposals.find((p) => p.id === proposalId);
  if (!proposal) return { success: false, error: "Proposal not found" };
  if (proposal.status !== 0) return { success: false, error: "The vote on this home is closed." };
  if (nowSeconds() < proposal.deadline) return { success: false, error: "The vote is still open." };

  const totalVotes = proposal.yesVotes + proposal.noVotes;
  if (totalVotes < quorumVotes()) {
    return { success: false, error: "Too few people have voted for the result to count." };
  }

  proposal.status = proposal.yesVotes > proposal.noVotes ? 1 : 2;
  // J4: listing-backed PASSED proposals queue for priority matching instead of
  // admin execution (contract parity: finalize_proposal enqueues on-chain).
  if (proposal.status === 1) {
    const s = getState();
    const listing = getListings(s).find((l) => l.proposalId === proposalId);
    if (listing) {
      if (!s.fundingQueue) s.fundingQueue = [];
      s.fundingQueue.push(proposalId);
    }
  }
  return { success: true };
}

// ── J4: funding queue + permissionless priority matching ─────────────────────

export interface SimQueueEntry {
  proposalId: number;
  listingId: number;
  title: string;
  askEur: number;
  marketRentRefEur: number;
  qualityScore: number;
  /** EUR/mo the covenant sits below the 20% baseline cap (0 without covenant). */
  discountEur: number;
  fundable: boolean;
}

/** Priority exactly as Governance.get_proposal_priority_public packs it:
 *  quality score (dominant) * 1e9 + covenant discount depth, saturated. */
function simQueuePriority(entry: { qualityScore: number; discountEur: number }): number {
  return entry.qualityScore * 1_000_000_000 + Math.min(entry.discountEur, 999_999_999);
}

function buildQueueEntry(s: SimState, proposalId: number): SimQueueEntry | null {
  const proposal = s.proposals.find((p) => p.id === proposalId);
  if (!proposal || proposal.status !== 1) return null; // only PASSED entries are live
  const listing = getListings(s).find((l) => l.proposalId === proposalId);
  if (!listing) return null;

  const qualityScore =
    listing.approvals > 0 ? Math.floor(listing.scoreSum / listing.approvals) : 0;
  let discountEur = 0;
  if (proposal.covenant?.isSet) {
    const ceilingMonthly = Math.floor(
      Math.floor((proposal.amount * proposal.covenant.rentCeilingBps) / 10000) / 12
    );
    const baselineCap = Math.floor(
      (listing.marketRentRefEur * (10000 - AFFORDABILITY_BASELINE_BPS)) / 10000
    );
    // >= 0 by the baseline check at covenant attach.
    discountEur = baselineCap - ceilingMonthly;
  }
  const available = s.fund.totalDeposits - s.fund.totalInDefi - s.fund.totalAllocated;
  return {
    proposalId,
    listingId: listing.id,
    title: proposal.title,
    askEur: proposal.amount,
    marketRentRefEur: listing.marketRentRefEur,
    qualityScore,
    discountEur,
    fundable: proposal.amount <= available,
  };
}

export function simGetFundingQueue(): SimQueueEntry[] {
  const s = getState();
  return (s.fundingQueue ?? [])
    .map((pid) => buildQueueEntry(s, pid))
    .filter((e): e is SimQueueEntry => e !== null);
}

/** Mirrors HousingFund.match_next: fund the best affordable PASSED
 *  listing-backed proposal — quality score, then covenant discount depth,
 *  then FIFO (strictly greater displaces). Records the acquisition at the ask
 *  and opens the distribution via the existing lifecycle. */
export function simMatchNext(): {
  success: boolean;
  error?: string;
  fundedProposalId?: number;
  askEur?: number;
  qualityScore?: number;
} {
  const s = getState();
  if (s.fund.isPaused) return { success: false, error: "The fund is closed for a moment." };
  const queue = s.fundingQueue ?? [];
  if (queue.length === 0) return { success: false, error: "There is no approved home to buy." };

  let best: SimQueueEntry | null = null;
  for (const pid of queue) {
    const entry = buildQueueEntry(s, pid);
    if (!entry || !entry.fundable) continue;
    if (!best || simQueuePriority(entry) > simQueuePriority(best)) best = entry;
  }
  if (!best) return { success: false, error: "The fund doesn't have enough free money for the next home." };

  const winner = best;
  const proposal = s.proposals.find((p) => p.id === winner.proposalId)!;
  proposal.status = 3; // EXECUTED via matching
  if (!s.acquisitionByProperty) s.acquisitionByProperty = {};
  s.acquisitionByProperty[winner.proposalId] = winner.askEur;

  const opened = simOpenDistribution(winner.proposalId);
  if (!opened.success) {
    // Fail closed like the on-chain tx: roll the status flip back.
    proposal.status = 1;
    delete s.acquisitionByProperty[winner.proposalId];
    return { success: false, error: opened.error };
  }

  // W1c: bind the voted covenant to rent enforcement at funding time —
  // mirrors match_next's on-chain conditional sync (9d1b219). Runs after the
  // distribution opened; on-chain the whole tx is atomic, so post-open sync
  // yields the identical final state without needing a rollback branch.
  if (proposal.covenant?.isSet) {
    if (!s.covenantSyncedByProperty) s.covenantSyncedByProperty = {};
    s.covenantSyncedByProperty[winner.proposalId] = {
      rentCeilingBps: proposal.covenant.rentCeilingBps,
      lockYears: proposal.covenant.lockYears,
    };
  }

  // Head advance: drop settled entries (matched or otherwise no longer PASSED).
  s.fundingQueue = queue.filter((pid) => {
    const p = s.proposals.find((x) => x.id === pid);
    return p !== undefined && p.status === 1;
  });

  return {
    success: true,
    fundedProposalId: winner.proposalId,
    askEur: winner.askEur,
    qualityScore: winner.qualityScore,
  };
}

export function simExecuteProposal(proposalId: number): { success: boolean; error?: string; fsftMinted?: number } {
  const proposal = getState().proposals.find((p) => p.id === proposalId);
  if (!proposal) return { success: false, error: "Proposal not found" };
  if (proposal.status !== 1) return { success: false, error: "The members haven't approved this home yet." };
  proposal.status = 3;
  return { success: true };
}

export function simOpenDistribution(proposalId: number): { success: boolean; error?: string } {
  const s = getState();
  const proposal = s.proposals.find((p) => p.id === proposalId);
  if (!proposal) return { success: false, error: "Proposal not found" };
  if (proposal.status !== 3) return { success: false, error: "Proposal must be executed first" };
  if (proposal.distributionOpened) return { success: false, error: "Distribution already open" };

  const available = s.fund.totalDeposits - s.fund.totalInDefi - s.fund.totalAllocated;
  if (proposal.amount > available) return { success: false, error: "The fund doesn't have enough free money for that right now." };
  if (s.fund.totalDeposits <= 0) return { success: false, error: "No deposits in fund" };

  proposal.distributionOpened = true;
  proposal.distributionAmount = proposal.amount;
  proposal.distributionSnapshotDeposits = s.fund.totalDeposits;
  proposal.distributionClaimed = 0;
  proposal.claimedBy = [];

  s.fund.totalAllocated += proposal.amount;
  s.fund.lastAssetSalePrice = proposal.amount;
  s.fund.lastFsftMinted = proposal.amount;
  s.fund.tokenPriceBps = 10_000;

  return { success: true };
}

export function simGetClaimableAmount(proposalId: number, address: string): number {
  const s = getState();
  const proposal = s.proposals.find((p) => p.id === proposalId);
  if (!proposal || !proposal.distributionOpened) return 0;
  if (proposal.claimedBy.includes(address)) return 0;

  const acct = getOrCreateAccount(address);
  if (acct.depositedAmount <= 0) return 0;
  if (proposal.distributionSnapshotDeposits <= 0) return 0;

  const raw = Math.floor((proposal.distributionAmount * acct.depositedAmount) / proposal.distributionSnapshotDeposits);
  const remaining = Math.max(0, proposal.distributionAmount - proposal.distributionClaimed);
  return Math.max(0, Math.min(raw, remaining));
}

export function simClaimDistribution(
  proposalId: number,
  address: string
): { success: boolean; error?: string; claimedAmount?: number } {
  const s = getState();
  const proposal = s.proposals.find((p) => p.id === proposalId);
  if (!proposal) return { success: false, error: "Proposal not found" };
  if (!proposal.distributionOpened) return { success: false, error: "The shares of this home aren't being handed out yet." };
  if (proposal.claimedBy.includes(address)) return { success: false, error: "You already have your shares in this home." };

  const claimable = simGetClaimableAmount(proposalId, address);
  if (claimable <= 0) return { success: false, error: "There are no shares waiting for you in this home." };

  const acct = getOrCreateAccount(address);
  acct.fsftBalance += claimable;

  proposal.claimedBy.push(address);
  proposal.distributionClaimed += claimable;

  s.fund.fsftTotalSupply += claimable;
  acct.fsftVotingAttested = acct.fsftVotingAttested || claimable > 0;

  return { success: true, claimedAmount: claimable };
}

// ── DEX ───────────────────────────────────────────────────────────────────────

function getOrderById(state: SimState, orderId: number): SimDexOrder | undefined {
  return state.dex.orders.find((o) => o.id === orderId);
}

function expireOpenOrders(state: SimState): void {
  const now = nowSeconds();
  for (const order of state.dex.orders) {
    if (order.status !== "open" && order.status !== "partial") continue;
    if (order.expiresAt > now) continue;
    order.status = "expired";
    order.remaining = 0;
    order.updatedAt = now;
    releaseOrderLocks(state, order);
  }
}

function releaseOrderLocks(state: SimState, order: SimDexOrder): void {
  const owner = getOrCreateAccount(order.owner);
  if (order.side === "buy" && order.reservedEurRemaining > 0) {
    owner.lockedEur = Math.max(0, roundTo4(owner.lockedEur - order.reservedEurRemaining));
    order.reservedEurRemaining = 0;
  }
  if (order.side === "sell" && order.reservedFsftRemaining > 0) {
    owner.lockedFsft = Math.max(0, roundTo4(owner.lockedFsft - order.reservedFsftRemaining));
    order.reservedFsftRemaining = 0;
  }
}

function settleTrade(state: SimState, buyOrder: SimDexOrder, sellOrder: SimDexOrder, amount: number, tradePrice: number): void {
  const buyer = getOrCreateAccount(buyOrder.owner);
  const seller = getOrCreateAccount(sellOrder.owner);

  const cost = ceilCurrency(amount * tradePrice);

  if (buyer.lockedEur < cost) return;
  if (seller.lockedFsft < amount) return;

  buyer.lockedEur = roundTo4(Math.max(0, buyer.lockedEur - cost));
  buyer.eurBalance = roundTo4(Math.max(0, buyer.eurBalance - cost));
  buyer.fsftBalance = roundTo4(buyer.fsftBalance + amount);

  seller.lockedFsft = roundTo4(Math.max(0, seller.lockedFsft - amount));
  seller.fsftBalance = roundTo4(Math.max(0, seller.fsftBalance - amount));
  seller.eurBalance = roundTo4(seller.eurBalance + cost);

  buyOrder.remaining = roundTo4(Math.max(0, buyOrder.remaining - amount));
  sellOrder.remaining = roundTo4(Math.max(0, sellOrder.remaining - amount));
  buyOrder.reservedEurRemaining = roundTo4(Math.max(0, buyOrder.reservedEurRemaining - cost));
  sellOrder.reservedFsftRemaining = roundTo4(Math.max(0, sellOrder.reservedFsftRemaining - amount));

  buyOrder.status = buyOrder.remaining > 0 ? "partial" : "filled";
  sellOrder.status = sellOrder.remaining > 0 ? "partial" : "filled";
  buyOrder.updatedAt = nowSeconds();
  sellOrder.updatedAt = nowSeconds();

  state.dex.trades.unshift({
    id: state.dex.nextTradeId++,
    buyOrderId: buyOrder.id,
    sellOrderId: sellOrder.id,
    buyer: buyOrder.owner,
    seller: sellOrder.owner,
    amount,
    priceEur: tradePrice,
    executedAt: nowSeconds(),
  });

  if (buyOrder.status === "filled") releaseOrderLocks(state, buyOrder);
  if (sellOrder.status === "filled") releaseOrderLocks(state, sellOrder);
}

function matchOrder(state: SimState, taker: SimDexOrder): void {
  expireOpenOrders(state);
  if (taker.status !== "open" && taker.status !== "partial") return;

  const candidates = state.dex.orders.filter((o) => {
    if (o.id === taker.id) return false;
    if (o.status !== "open" && o.status !== "partial") return false;
    if (o.remaining <= 0) return false;
    if (o.owner === taker.owner) return false;

    if (taker.side === "buy") {
      return o.side === "sell" && o.priceEur <= taker.priceEur;
    }
    return o.side === "buy" && o.priceEur >= taker.priceEur;
  });

  candidates.sort((a, b) => a.createdAt - b.createdAt);

  for (const maker of candidates) {
    if (taker.remaining <= 0) break;

    const amount = roundTo4(Math.min(taker.remaining, maker.remaining));
    if (amount <= 0) continue;
    const tradePrice = roundTo4(maker.priceEur);

    const buyOrder = taker.side === "buy" ? taker : maker;
    const sellOrder = taker.side === "sell" ? taker : maker;
    settleTrade(state, buyOrder, sellOrder, amount, tradePrice);
  }
}

export function simPlaceDexOrder(
  address: string,
  side: "buy" | "sell",
  amount: number,
  limitPriceEur?: number
): { success: boolean; error?: string; order?: SimDexOrder } {
  const state = getState();
  const acct = getOrCreateAccount(address);
  expireOpenOrders(state);

  if (!acct.investorRole) return { success: false, error: "Complete KYC to trade FSFT/EUR." };
  if (amount <= 0) return { success: false, error: "Fill in an amount above zero." };

  const reference = getReferenceFsftPriceEur(state);
  const { min, max } = allowedPriceBand(reference);
  const priceEur = roundTo4(limitPriceEur && limitPriceEur > 0 ? limitPriceEur : reference);

  if (!inPriceBand(priceEur, min, max)) {
    return {
      success: false,
      error: `Price outside the allowed estimated share price band. Allowed range: €${min.toFixed(4)} - €${max.toFixed(4)}`,
    };
  }

  const now = nowSeconds();
  const order: SimDexOrder = {
    id: state.dex.nextOrderId++,
    side,
    owner: address,
    amount: roundTo4(amount),
    remaining: roundTo4(amount),
    priceEur,
    status: "open",
    createdAt: now,
    updatedAt: now,
    expiresAt: now + dexOrderTtlSeconds(),
    reservedEurRemaining: 0,
    reservedFsftRemaining: 0,
  };

  if (side === "buy") {
    const required = ceilCurrency(amount * priceEur);
    if (acct.eurBalance - acct.lockedEur < required) {
      return { success: false, error: "Insufficient EUR wallet balance for buy order" };
    }
    acct.lockedEur = roundTo4(acct.lockedEur + required);
    order.reservedEurRemaining = required;
  } else {
    if (acct.fsftBalance - acct.lockedFsft < amount) {
      return { success: false, error: "Insufficient FSFT balance for sell order" };
    }
    acct.lockedFsft = roundTo4(acct.lockedFsft + amount);
    order.reservedFsftRemaining = roundTo4(amount);
  }

  state.dex.orders.unshift(order);
  matchOrder(state, order);

  if (order.remaining <= 0) {
    order.status = "filled";
    order.remaining = 0;
  } else if (order.remaining < order.amount) {
    order.status = "partial";
  }

  return { success: true, order };
}

export function simCancelDexOrder(address: string, orderId: number): { success: boolean; error?: string } {
  const state = getState();
  expireOpenOrders(state);
  const account = getOrCreateAccount(address);
  if (!account.investorRole) return { success: false, error: "Complete KYC to trade FSFT/EUR." };

  const order = getOrderById(state, orderId);
  if (!order) return { success: false, error: "Order not found" };
  if (order.owner !== address) return { success: false, error: "Only the order owner can cancel" };
  if (order.status === "filled" || order.status === "cancelled" || order.status === "expired") {
    return { success: false, error: "Order cannot be cancelled" };
  }

  order.status = "cancelled";
  order.remaining = 0;
  order.updatedAt = nowSeconds();
  releaseOrderLocks(state, order);

  return { success: true };
}

export function simGetDexOrderbook(address?: string) {
  const state = getState();
  expireOpenOrders(state);
  const referencePrice = getReferenceFsftPriceEur(state);
  const band = allowedPriceBand(referencePrice);

  const openOrders = state.dex.orders.filter((o) => o.status === "open" || o.status === "partial");
  const buyOrders = openOrders.filter((o) => o.side === "buy").sort((a, b) => b.priceEur - a.priceEur || a.createdAt - b.createdAt);
  const sellOrders = openOrders.filter((o) => o.side === "sell").sort((a, b) => a.priceEur - b.priceEur || a.createdAt - b.createdAt);

  return {
    priceReferenceEur: referencePrice,
    priceBandMinEur: band.min,
    priceBandMaxEur: band.max,
    buyOrders,
    sellOrders,
    userOrders: address ? state.dex.orders.filter((o) => o.owner === address) : [],
    recentTrades: state.dex.trades.slice(0, 20),
    source: "simulation" as const,
  };
}

// ── Rewards ───────────────────────────────────────────────────────────────────

function computeRewardsForAddress(address: string): {
  claimable: number;
  nextClaimableEpoch: number;
  uptoEpoch: number;
} {
  const state = getState();
  const acct = getOrCreateAccount(address);
  const lastClaimed = state.rewards.lastClaimedEpochByAddress[address] ?? -1;

  const current = currentRewardEpoch();
  const uptoEpoch = Math.min(TOTAL_REWARD_EPOCHS - 1, current - 1);
  const start = Math.max(0, lastClaimed + 1);

  if (uptoEpoch < start) {
    return { claimable: 0, nextClaimableEpoch: start, uptoEpoch };
  }

  let claimable = 0;
  const totalDeposits = getTotalDepositsForRewards(state);
  const fsftHolders = getFsftRewardsHolderCount(state);

  for (let epoch = start; epoch <= uptoEpoch; epoch++) {
    const emission = REWARD_EMISSION_SCHEDULE[epoch] ?? 0;
    if (emission <= 0) continue;

    const depositPool = Math.floor((emission * 40) / 100);
    const fsftPool = Math.floor((emission * 40) / 100);
    const governancePool = emission - depositPool - fsftPool;

    let epochShare = 0;

    if (depositPool > 0 && totalDeposits > 0 && acct.depositedAmount > 0) {
      epochShare += (depositPool * acct.depositedAmount) / totalDeposits;
    }

    if (fsftPool > 0 && fsftHolders > 0 && acct.fsftRewardsAttested && acct.fsftBalance > 0) {
      epochShare += fsftPool / fsftHolders;
    }

    const voters = getVoteParticipantsForEpoch(state, epoch);
    if (governancePool > 0 && voters.length > 0 && voters.includes(address)) {
      epochShare += governancePool / voters.length;
    }

    claimable += Math.floor(epochShare);
  }

  return { claimable, nextClaimableEpoch: start, uptoEpoch };
}

function buildRewardsEligibility(
  state: SimState,
  address: string,
  account: SimAccountState,
  claimable: number
): SimRewardsEligibility {
  const investorRole = account.investorRole;
  const depositBucketEligible = investorRole && account.depositedAmount > 0;
  const fsftRewardsAttested = account.fsftRewardsAttested;
  const fsftBucketEligible = investorRole && account.fsftBalance > 0 && fsftRewardsAttested;

  const hasGovernanceParticipation = Object.values(state.rewards.voteParticipantsByEpoch).some(
    (bucket) => Boolean(bucket[address])
  );
  const governanceBucketHint = hasGovernanceParticipation
    ? "You have governance activity on record. Keep voting to stay in this reward bucket."
    : "Vote on an active proposal to unlock the governance reward bucket.";

  const nextSteps: string[] = [];
  if (!investorRole) {
    nextSteps.push("Complete KYC to unlock FSP rewards.");
  }
  if (investorRole && !depositBucketEligible) {
    nextSteps.push("Add EURs in Invest to join the deposit reward bucket.");
  }
  if (investorRole && account.fsftBalance <= 0) {
    nextSteps.push("Hold FSFT to join the FSFT reward bucket.");
  } else if (investorRole && account.fsftBalance > 0 && !fsftRewardsAttested) {
    nextSteps.push("Enable FSFT rewards in Portfolio.");
  }
  if (investorRole && !hasGovernanceParticipation) {
    nextSteps.push("Vote in Proposals to start earning governance rewards.");
  }
  if (claimable < 1) {
    nextSteps.push("Claims open once your amount reaches at least 1 FSP.");
  }

  return {
    investorRole,
    depositBucketEligible,
    fsftBucketEligible,
    governanceBucketHint,
    fsftRewardsAttested,
    fsftProofMode: account.fsftVotingAttested ? "aztec-private-proven" : "none",
    canClaimNow: claimable >= 1,
    nextSteps,
  };
}

export function simGetRewardsStatus(address: string) {
  const state = getState();
  const acct = getOrCreateAccount(address);
  const current = currentRewardEpoch();
  const emittedToDate = REWARD_EMISSION_SCHEDULE.slice(0, Math.min(current, TOTAL_REWARD_EPOCHS)).reduce((a, b) => a + b, 0);
  const pending = computeRewardsForAddress(address);
  const eligibility = buildRewardsEligibility(state, address, acct, pending.claimable);

  return {
    token: {
      symbol: REWARD_TOKEN_SYMBOL,
      totalSupply: REWARD_TOKEN_TOTAL_SUPPLY,
      distributionPool: REWARD_DISTRIBUTION_POOL,
      years: REWARD_YEARS,
      totalEpochs: TOTAL_REWARD_EPOCHS,
    },
    weighting: {
      deposit: 40,
      fsft: 40,
      governance: 20,
    },
    currentEpoch: current,
    lastClaimedEpoch: state.rewards.lastClaimedEpochByAddress[address] ?? -1,
    nextClaimableEpoch: pending.nextClaimableEpoch,
    claimableUptoEpoch: pending.uptoEpoch,
    claimable: pending.claimable,
    claimMin: 1,
    emittedToDate,
    totalClaimed: state.rewards.totalClaimed,
    balance: acct.protocolTokenBalance,
    fsftRewardsAttested: acct.fsftRewardsAttested,
    eligibility,
    source: "simulation" as const,
    nextEpochAt: rewardEpochStartMs(Math.min(current + 1, TOTAL_REWARD_EPOCHS)),
  };
}

export function simGetRewardsOverview() {
  const state = getState();
  const current = currentRewardEpoch();
  const emittedToDate = REWARD_EMISSION_SCHEDULE.slice(0, Math.min(current, TOTAL_REWARD_EPOCHS)).reduce((a, b) => a + b, 0);
  const yearlySchedule = YEAR_SPLITS_BPS.map((bps, index) => ({
    year: index + 1,
    percent: bps / 100,
    tokens: Math.floor((REWARD_DISTRIBUTION_POOL * bps) / 10_000),
  }));

  return {
    token: {
      symbol: REWARD_TOKEN_SYMBOL,
      totalSupply: REWARD_TOKEN_TOTAL_SUPPLY,
      distributionPool: REWARD_DISTRIBUTION_POOL,
      years: REWARD_YEARS,
      totalEpochs: TOTAL_REWARD_EPOCHS,
    },
    weighting: {
      deposit: 40,
      fsft: 40,
      governance: 20,
    },
    curveYearlyPercents: YEAR_SPLITS_BPS.map((bps) => bps / 100),
    yearlySchedule,
    currentEpoch: current,
    claimMin: 1,
    emittedToDate,
    totalClaimed: state.rewards.totalClaimed,
    remainingPool: Math.max(0, REWARD_DISTRIBUTION_POOL - emittedToDate),
    epochsRemaining: Math.max(0, TOTAL_REWARD_EPOCHS - current),
    nextEpochAt: rewardEpochStartMs(Math.min(current + 1, TOTAL_REWARD_EPOCHS)),
    source: "simulation" as const,
  };
}

export function simClaimRewards(address: string): { success: boolean; error?: string; claimed?: number } {
  const state = getState();
  const acct = getOrCreateAccount(address);
  if (!acct.investorRole) return { success: false, error: "Become a member of the fund first." };

  const { claimable, uptoEpoch } = computeRewardsForAddress(address);
  if (claimable < 1) {
    return { success: false, error: "Claimable amount is below minimum (1 token)" };
  }

  acct.protocolTokenBalance += claimable;
  state.rewards.totalClaimed += claimable;
  state.rewards.lastClaimedEpochByAddress[address] = uptoEpoch;

  return { success: true, claimed: claimable };
}

// ── Property deeds ───────────────────────────────────────────────────────────

/** Mirrors /api/property's live read: the fund mints a deed (token id =
 *  proposal id + 1, token 0 reserved) when a funded proposal's payout opens,
 *  valued at the payout amount. */
export function simGetProperties(): Array<{
  proposalId: number;
  tokenId: number;
  owner: string;
  valuationEur: number;
  distributionOpen: boolean;
}> {
  return getState()
    .proposals.filter((p) => p.distributionOpened)
    .map((p) => ({
      proposalId: p.id,
      tokenId: p.id + 1,
      owner: SIM_HOUSING_FUND_ADDRESS,
      valuationEur: p.distributionAmount,
      distributionOpen: p.distributionOpened,
    }));
}

// ── Guided demo (/demo) ───────────────────────────────────────────────────────
//
// The guided walkthrough plays ONE persona (DEMO_ACCOUNT_INDEX, the seeded
// unverified test4) through verify → invest → vote → own → earn on the
// featured Maashaven proposal. The user's own steps go through the ordinary
// API routes; only the steps a keeper or the passage of time performs (closing
// the vote and buying the home, a month of rent) are demo shortcuts here, and
// each one reuses the same sim functions the regular routes call.

function demoAddress(): string {
  const account = SIM_ACCOUNTS.find((a) => a.index === DEMO_ACCOUNT_INDEX);
  if (!account) throw new Error(`Demo account ${DEMO_ACCOUNT_INDEX} missing from SIM_ACCOUNTS`);
  return account.address;
}

function demoProposal(s: SimState): SimProposal {
  const proposal = s.proposals.find((p) => p.id === DEMO_PROPOSAL_ID);
  if (!proposal) throw new Error(`Demo proposal ${DEMO_PROPOSAL_ID} missing from the simulation`);
  return proposal;
}

/** Throw away this visitor's simulated state and start from the seed (seeded votes are
 *  open for a day). */
export function simResetDemo(): void {
  currentScope().state = createInitialState();
}

export interface SimDemoSnapshot {
  account: { index: number; alias: string; address: string };
  verified: boolean;
  eurBalance: number;
  deposited: number;
  shares: number;
  totalShares: number;
  /** Return on rent (ROR) in basis points — rent = ROR × purchase price. */
  rorBps: number;
  proposal: {
    id: number;
    title: string;
    amount: number;
    yesVotes: number;
    noVotes: number;
    quorumRequired: number;
    status: number;
    votingOpen: boolean;
    distributionOpened: boolean;
  };
  hasVoted: boolean;
  sharesClaimable: number;
  hasClaimedShares: boolean;
  monthlyRent: number;
  rentEarned: number;
  rentClaimable: number;
  rentWithdrawn: number;
  rentReinvested: number;
}

/** Everything the guided demo needs about its one persona. Sim-only: the
 *  private-ballot "has voted" bit is readable here because the simulation keeps
 *  ballots in server memory; the live network deliberately exposes no such read. */
export function simGetDemoSnapshot(): SimDemoSnapshot {
  const s = getState();
  const address = demoAddress();
  const account = SIM_ACCOUNTS.find((a) => a.index === DEMO_ACCOUNT_INDEX)!;
  const acct = getOrCreateAccount(address);
  const proposal = demoProposal(s);
  const portfolio = simGetPortfolio(address);
  return {
    account: { index: account.index, alias: account.alias, address },
    verified: acct.kycVerified,
    eurBalance: acct.eurBalance,
    deposited: acct.depositedAmount,
    shares: acct.fsftBalance,
    totalShares: s.fund.fsftTotalSupply,
    rorBps: s.fund.rorBps,
    proposal: {
      id: proposal.id,
      title: proposal.title,
      amount: proposal.amount,
      yesVotes: proposal.yesVotes,
      noVotes: proposal.noVotes,
      quorumRequired: proposal.quorumRequired,
      status: proposal.status,
      votingOpen: proposal.status === 0 && nowSeconds() < proposal.deadline,
      distributionOpened: proposal.distributionOpened,
    },
    hasVoted: proposal.votedBy.includes(address),
    sharesClaimable: simGetClaimableAmount(proposal.id, address),
    hasClaimedShares: proposal.claimedBy.includes(address),
    monthlyRent: demoMonthlyRent(s, proposal),
    rentEarned: portfolio.rentEarned,
    rentClaimable: portfolio.rentClaimable,
    rentWithdrawn: portfolio.rentWithdrawn,
    rentReinvested: portfolio.rentReinvested,
  };
}

/** One month of ROR rent on the featured home: ROR × acquisition / 12, floored
 *  at each step like record_rent. Acquisition = the funded amount. */
function demoMonthlyRent(s: SimState, proposal: SimProposal): number {
  const acquisition = s.acquisitionByProperty?.[proposal.id] ?? proposal.amount;
  return Math.floor(Math.floor((acquisition * s.fund.rorBps) / 10000) / 12);
}

/** Demo shortcut for what the voting window + keeper do: close the vote now,
 *  then — if it passed — fund the home and open its share payout. */
export function simDemoCloseVoteAndFund(): { success: boolean; error?: string; approved?: boolean } {
  const s = getState();
  const proposal = demoProposal(s);
  if (proposal.status !== 0) return { success: false, error: "The vote on this home is already closed" };
  proposal.deadline = nowSeconds() - 1;
  const finalized = simFinalizeProposal(proposal.id);
  if (!finalized.success) return finalized;
  // Re-read: finalize mutated the status the guard above narrowed.
  if (demoProposal(s).status !== 1) return { success: true, approved: false };

  const executed = simExecuteProposal(proposal.id);
  if (!executed.success) return executed;
  if (!s.acquisitionByProperty) s.acquisitionByProperty = {};
  s.acquisitionByProperty[proposal.id] = proposal.amount;
  if (proposal.covenant?.isSet) {
    const synced = simSyncProposalCovenant(proposal.id);
    if (!synced.success) return synced;
  }
  const opened = simOpenDistribution(proposal.id);
  if (!opened.success) return opened;
  return { success: true, approved: true };
}

/** Demo shortcut for a year passing. The other members collect their shares in
 *  the home, as they would have by then, so the rent is split the way it would
 *  be in a full fund. Then the tenants pay twelve months of rent, each through
 *  the ordinary monthly rent check. */
export function simDemoCollectRent(): { success: boolean; error?: string; amount?: number } {
  const s = getState();
  const proposal = demoProposal(s);
  if (proposal.status !== 3) return { success: false, error: "The home has not been bought yet" };
  for (const { address } of SIM_ACCOUNTS) {
    if (address === demoAddress() || simGetClaimableAmount(proposal.id, address) <= 0) continue;
    const claimed = simClaimDistribution(proposal.id, address);
    if (!claimed.success) return claimed;
  }
  const monthly = demoMonthlyRent(s, proposal);
  for (let month = 0; month < 12; month++) {
    const recorded = simRecordRent(proposal.id, monthly);
    if (!recorded.success) return recorded;
  }
  return { success: true, amount: monthly * 12 };
}

// ── The other demo stories (seller, housing council, home seeker) ─────────────
//
// Same rule as the saver's story above: a visitor's own steps use the ordinary
// API routes. These functions only play the parts of other people (the council,
// voting members, the fund office) or the passage of time, and each one calls
// the same sim functions the regular routes call.

type SimStepResult = { success: boolean; error?: string };

/** Ceiling and term for homes that arrive through a story, the same promise
 *  the seeded homes carry. */
const STORY_RENT_CEILING_BPS = 350;
const STORY_LOCK_YEARS = 20;

function simAddress(index: number): string {
  const account = SIM_ACCOUNTS.find((a) => a.index === index);
  if (!account) throw new Error(`Account ${index} missing from SIM_ACCOUNTS`);
  return account.address;
}

/** A home as the stories follow it, from offer to purchase. */
export interface SimStoryHome {
  listingId: number;
  title: string;
  askEur: number;
  /** 1 submitted, 2 council approved, 3 put to the members, 4 turned down. */
  listingStatus: number;
  proposalId: number | null;
  /** 0 voting, 1 approved, 2 voted down, 3 bought; null before the vote. */
  proposalStatus: number | null;
  yesVotes: number;
  noVotes: number;
  /** The fund has enough free money for it right now. */
  affordable: boolean;
}

export interface SimStoryHomes {
  seller: { index: number; address: string; home: SimStoryHome | null };
  council: { index: number; address: string; home: SimStoryHome };
}

function storyHome(s: SimState, listing: SimListing): SimStoryHome {
  const proposal =
    listing.proposalId === undefined
      ? null
      : (s.proposals.find((p) => p.id === listing.proposalId) ?? null);
  const available = s.fund.totalDeposits - s.fund.totalInDefi - s.fund.totalAllocated;
  return {
    listingId: listing.id,
    title: listing.title ?? `Home ${listing.id + 1}`,
    askEur: listing.askEur,
    listingStatus: listing.status,
    proposalId: proposal?.id ?? null,
    proposalStatus: proposal?.status ?? null,
    yesVotes: proposal?.yesVotes ?? 0,
    noVotes: proposal?.noVotes ?? 0,
    affordable: listing.askEur <= available,
  };
}

/** The home the demo seller offered most recently, if any. */
function sellerListing(s: SimState): SimListing | null {
  const seller = simAddress(SELLER_ACCOUNT_INDEX);
  return getListings(s).filter((l) => l.proposer === seller).at(-1) ?? null;
}

export function simGetStoryHomes(): SimStoryHomes {
  const s = getState();
  const mine = sellerListing(s);
  const underReview = getListings(s).find((l) => l.id === COUNCIL_LISTING_ID);
  if (!underReview) throw new Error(`Listing ${COUNCIL_LISTING_ID} missing from the simulation`);
  return {
    seller: {
      index: SELLER_ACCOUNT_INDEX,
      address: simAddress(SELLER_ACCOUNT_INDEX),
      home: mine ? storyHome(s, mine) : null,
    },
    council: {
      index: COUNCIL_ACCOUNT_INDEX,
      address: simAddress(COUNCIL_ACCOUNT_INDEX),
      home: storyHome(s, underReview),
    },
  };
}

/** Put a council-approved home to the members with its rent promise attached,
 *  open for a day like the seeded votes. */
function openStoryVote(listing: SimListing, proposer: string): SimStepResult {
  const created = simCreateProposalFromListing(
    proposer,
    listing.id,
    listing.title ?? `Home ${listing.id + 1}`,
    "Checked by the housing council and put to the members."
  );
  if (!created.success || !created.proposal) return { success: false, error: created.error };
  created.proposal.deadline = nowSeconds() + SEEDED_VOTING_WINDOW_SECONDS;
  return simSetCovenant(proposer, created.proposal.id, STORY_RENT_CEILING_BPS, STORY_LOCK_YEARS);
}

/** Seller's story: the housing council approves the home and it goes to a vote. */
export function simDemoCouncilApprovesSeller(): SimStepResult {
  const listing = sellerListing(getState());
  if (!listing) return { success: false, error: "No home has been offered yet" };
  const reviewed = simCouncilReview(simAddress(COUNCIL_ACCOUNT_INDEX), listing.id, "approve", 80);
  if (!reviewed.success) return reviewed;
  return openStoryVote(listing, simAddress(MEMBER_ACCOUNT_INDEX));
}

/** Seller's story: the members vote yes and the vote closes. */
export function simDemoMembersApproveSeller(): SimStepResult {
  const s = getState();
  const listing = sellerListing(s);
  const proposal = s.proposals.find((p) => p.id === listing?.proposalId);
  if (!proposal) return { success: false, error: "The members are not voting on this home yet" };
  if (proposal.status !== 0) return { success: false, error: "The vote on this home is already closed" };
  for (const index of [MEMBER_ACCOUNT_INDEX, COUNCIL_ACCOUNT_INDEX]) {
    const address = simAddress(index);
    if (proposal.votedBy.includes(address)) continue;
    const voted = simCastVote(address, proposal.id, true);
    if (!voted.success) return voted;
  }
  proposal.deadline = nowSeconds() - 1;
  return simFinalizeProposal(proposal.id);
}

/** Seller's story: the fund buys approved homes, best-reviewed first, until it
 *  reaches the seller's or runs out of free money. */
export function simDemoBuySellerHome(): SimStepResult {
  const s = getState();
  const listing = sellerListing(s);
  const proposal = s.proposals.find((p) => p.id === listing?.proposalId);
  if (!proposal) return { success: false, error: "The members have not approved this home yet" };
  for (let left = simGetFundingQueue().length; left > 0 && proposal.status === 1; left--) {
    const matched = simMatchNext();
    if (!matched.success) return matched;
  }
  return proposal.status === 3
    ? { success: true }
    : { success: false, error: "The members have not approved this home yet" };
}

/** Council's story: the approved home goes to the members. */
export function simDemoOpenCouncilVote(): SimStepResult {
  const listing = getListings(getState()).find((l) => l.id === COUNCIL_LISTING_ID);
  if (!listing) return { success: false, error: "This home isn't on the list." };
  return openStoryVote(listing, simAddress(COUNCIL_ACCOUNT_INDEX));
}

/** Home seeker's story: ask for a tenth more rent than members agreed to. The
 *  attempt goes through the ordinary rent check, which must turn it down. */
export function simDemoTryHigherRent(): { refused: boolean } {
  const policy = simGetPropertyRentPolicy(SEEKER_PROPOSAL_ID);
  if (policy.maxMonthlyRent === null) {
    throw new Error(`Home ${SEEKER_PROPOSAL_ID} has no rent promise in force`);
  }
  const attempt = simRecordRent(SEEKER_PROPOSAL_ID, Math.ceil(policy.maxMonthlyRent * 1.1));
  return { refused: !attempt.success };
}
