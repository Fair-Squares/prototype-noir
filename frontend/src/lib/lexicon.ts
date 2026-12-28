/**
 * Canonical user-facing vocabulary (UX overhaul Phase 0).
 *
 * Single source of truth for the labels the app repeats, per the tiered
 * lexicon:
 *
 * - Tier 1 (neobank register + human-outcome words): free use.
 * - Tier 2 (deliberate finance jargon: NAV, covenant, secondary market…):
 *   headings/labels allowed, first appearance per screen gets an InfoDot
 *   one-liner — the canonical one-liners live here too.
 * - Tier 3 (protocol-internal): banned from primary UI, enforced by
 *   `__tests__/lexicon.test.ts` against BANNED_PRIMARY_UI_TERMS below.
 *   Sanctioned Tier-3 surfaces (see the test's EXCLUDED list): /reference
 *   and the projects Proofs panel.
 */

export interface BannedTerm {
  /** Stable name used in the ratchet baseline. */
  name: string;
  /** Applied to user-visible string literals / JSX text only. */
  pattern: RegExp;
  /** What to write instead. */
  hint: string;
}

/**
 * Tier-3 terms banned from primary UI.
 * The lexicon guard test extracts user-visible strings from app/components
 * sources and fails on any new occurrence.
 */
export const BANNED_PRIMARY_UI_TERMS: BannedTerm[] = [
  { name: "epoch", pattern: /\bepochs?\b/i, hint: 'say "reward month N of 120"' },
  { name: "bps", pattern: /\bbps\b/i, hint: "convert to a percentage (formatPctFromBps)" },
  { name: "attest", pattern: /\battest\w*/i, hint: 'say "confirm eligibility (private)"' },
  { name: "nullifier", pattern: /\bnullifiers?\b/i, hint: "protocol internal — drop or move to /reference" },
  { name: "shield", pattern: /\bshield\w*/i, hint: 'say "move to your private balance"' },
  { name: "escrow", pattern: /\bescrow\w*/i, hint: 'say "reserved — collect it below"' },
  { name: "aip-standard", pattern: /\bAIP-\d+/, hint: "token-standard IDs belong in /reference" },
  {
    name: "contract-function",
    pattern: /\b(record_rent|deposit_private|cast_vote_private|claim_rent|reinvest_rent|place_order|set_user_epoch_weights)\b/,
    hint: "contract entrypoint names never appear outside /reference",
  },
  {
    name: "block-height",
    pattern: /\bblock (height|number)s?\b/i,
    hint: "human time first — render deadlines via proposalLifecycle window labels",
  },
  {
    name: "technology-name",
    pattern: /\b(Aztec|Noir|Polkadot|Solana|Ethereum|blockchain)\b/,
    hint: "the model isn't tied to one network: say what the technology does for people",
  },
];
