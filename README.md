# Fair Squares: decentralized affordable housing fund

A privacy-first housing investment fund. Members deposit into one shared fund, vote on which homes it finances, receive fund shares when a home is bought, and share the rental income of every home. Zero-knowledge proofs keep individual positions and votes private while fund totals stay public.

**Fair Squares is technology-agnostic.** The model (one shared fund, member votes, capped cost-based rent, private positions with public totals) does not depend on a particular chain. This repository is one implementation of it, written in Noir for [Aztec](https://aztec.network).

> **Prototype.** Aztec v6 (`6.2.0`), local network and public testnet. Not audited, not production-ready, no real funds. Read [Known limits](#known-limits) before relying on any of it.

## Contents

1. [Quick start](#quick-start)
2. [How it works](#how-it-works)
3. [Known limits](#known-limits)
4. [Contracts](#contracts)
5. [Frontend](#frontend)
6. [Operating the local stack](#operating-the-local-stack)
7. [Testing](#testing)
8. [Troubleshooting](#troubleshooting)
9. [Project structure](#project-structure)

---

## Quick start

### Guided demo (no Docker, no blockchain)

You need Node 24 or later.

```bash
git clone https://github.com/fair-squares/prototype-noir.git
cd prototype-noir
./scripts/dev.sh demo
```

Open **http://localhost:3000**. You see a street with four front doors. Behind each one is a short story: Sofie has some savings, Amira needs a home, Henk is selling his house and Samir checks homes for the housing council. It runs on simulated data, and every visitor gets their own fund, kept in their browser for a day. Where you would normally wait for other people, a button skips ahead and says so. See [`docs/DEMO_RUNBOOK.md`](docs/DEMO_RUNBOOK.md).

### Full stack (Aztec network, contracts and frontend)

You need Node 24.12 or later and a running Docker with Compose v2.

```bash
./scripts/dev.sh up      # then open http://localhost:3000
./scripts/dev.sh e2e     # optional: end-to-end tests of the private flows
./scripts/dev.sh down    # stop and delete the local network's data
```

`up` checks what you have installed, installs the toolchain pinned in `.aztec-version` into `~/.aztec`, compiles the contracts on your machine (the published `azteclabs/aztec:6.2.0` image cannot), then starts the network, deploys and seeds the contracts, and builds the app. The first run downloads several gigabytes.

---

## How it works

```
Browser ── REST ──► Next.js (port 3000)
                      │  simulation (default): in-memory store
                      │  live (AZTEC_LIVE=true): server-side wallet + PXE
                      ▼
                    Aztec node (port 8080) ──► Anvil L1 (port 8545)
```

In live mode the **server** holds the wallet and the private execution environment for every demo account. There is no wallet in the browser yet, which is why live mode is for local use only.

### The two numbers a member sees

- **Share value** is the member's shares at the price paid for the homes.
- **Rent earnings** are a separate, claimable income stream that can be withdrawn or reinvested. Rent never inflates the share value.

Rent follows a cost-based formula, `rate of return × acquisition value`, not the market. The rent of all homes is pooled. The full model is in [`CLAUDE.md`](CLAUDE.md), section "Economic model".

### What is private

| What | Visibility |
|------|-----------|
| Who made a private deposit | **Private** |
| Your position and share balance | **Private** |
| How you voted | **Private**; only the running yes/no totals are public |
| Your distribution and rent claims (private path) | **Private** recipient |
| Total deposits, and so the size of each deposit as it lands | Public |
| Whether a deposit counts as small or large | Public |
| Proposals and who proposed them | Public |
| Rent recorded, amounts paid out per round | Public |

Some actions also have an opt-in public path, which does link an address to the action. Private actions by one member carry the same credential handle, so an observer can group them without learning who the member is. All known leaks are listed in `CLAUDE.md`, section "Privacy model".

---

## Known limits

These come from reading the contracts. They must be resolved before real money is involved.

- **Deposits do not collect money.** `HousingFund.deposit` and `deposit_private` record an amount but do not transfer EUR into the fund.
- **Withdrawals do not pay money out.** `withdraw` and `withdraw_private` reduce the recorded deposit but do not transfer EUR to the member, and they do not cancel shares the member already holds.
- **Payouts favour early depositors.** In each round 30% is reserved for small depositors and 70% goes to the earliest deposits first. The simulation splits pro rata instead, so its figures differ from the contracts.
- **The rent ceiling applies per entry.** `record_rent` rejects a single entry above the monthly ceiling, but does not add up several entries for the same month.
- **No yield on idle capital.** The fund can mark capital as parked, but no yield source is connected and none is earned.
- **No tenancy, land or first-loss logic** exists on chain.
- **Demo-only authentication.** In live mode any caller of the API can act as any demo account. Do not expose it beyond your own machine.
- **The secondary market is hidden.** The `FSFTDex` contract and the `/dex` page still work, but nothing in the app links to them.
- The frontend cannot drive the public testnet. Testnet is reached through the scripts in `scripts/`.

---

## Contracts

| Contract | Location | Purpose |
|----------|----------|---------|
| `KYCVerifier` | `contracts/kyc_verifier/` | Investor, property owner and council roles; private KYC credentials |
| `HousingFund` | `contracts/housing_fund/` | Deposits, withdrawals, share distribution, rent, covenants |
| `Governance` | `contracts/governance/` | Property listings, council review, proposals, private voting |
| `ProtocolRewards` | `contracts/protocol_rewards/` | Participation reward (FSP) emission and claims |
| `FSFTDex` | `contracts/fsft_dex/` | Anonymous FSFT/EUR order book (hidden in the app) |
| `deposit_note` | `contracts/deposit_note/` | Shared library: the private deposit note |

Tokens are instances of the vendored [aztec-standards](contracts/vendor/aztec-standards) contracts, not our own code:

| Instance | Standard | Minter |
|----------|----------|--------|
| FSFT (fund shares) | AIP-20 `Token` | `HousingFund` |
| EUR (test currency) | AIP-20 `Token` | `Dripper` faucet |
| FSP (participation rewards) | AIP-20 `Token` | `ProtocolRewards` |
| Property deed | AIP-721 `NFT` | `HousingFund` |

Minters are fixed at deployment, so the deployment order matters.

### Wiring after deployment

```
HousingFund.set_contracts(kyc_verifier, fund_token, governance)
HousingFund.set_property_nft(property_nft)
HousingFund.set_eur_token(eur_token)
ProtocolRewards.set_protocol_token(protocol_token)
```

### Main entry points

```
HousingFund
  deposit_private(...) / withdraw_private(hinted_deposit)      everyday private path
  deposit(amount: u64) / withdraw(amount: u64)                 public path
  claim_distribution_private(...)                              receive shares
  claim_rent_private(...) / reinvest_rent_private(...)         rent
  record_rent(property_id: u32, amount: u64)                   keeper only
  get_fund_stats() -> FundStatsView

Governance
  submit_listing(...) -> council_approve(...) -> create_proposal_from_listing(...)
  create_proposal(description_hash: Field, amount: u64) -> u32
  set_proposal_covenant(...)                                   rent ceiling and lock
  cast_vote_private(...)
  finalize_proposal(proposal_id: u32) / execute_proposal(proposal_id: u32)

KYCVerifier
  register_kyc(user) / issue_credential(recipient, nonce)
  revoke_kyc(user) and revoke_credential(commitment)           both are needed to revoke
```

---

## Frontend

Next.js 15, React 19 and Tailwind CSS 4. The mode is set by environment variables:

| Variable | Default | Effect |
|----------|---------|--------|
| `AZTEC_LIVE` | `false` | `true` makes the API routes use the real contracts |
| `NEXT_PUBLIC_SIMULATION` | `true` | Tells the UI it is running on the simulation |
| `NEXT_PUBLIC_DEV_MODE` | `false` | Shows developer tools and test accounts |
| `NEXT_PUBLIC_AZTEC_PXE_URL` | `http://localhost:8080` | Aztec node URL (`http://aztec:8080` in Docker) |
| `NEXT_PUBLIC_*_ADDRESS` | none | Contract and test account addresses, written by the bootstrap |

Live mode **does not fall back to the simulation**. If a contract read fails, the route returns an error.

| Page | Purpose |
|------|---------|
| `/` | The street: pick a person |
| `/demo/saver`, `/demo/home-seeker`, `/demo/seller`, `/demo/council` | Four short stories (simulation only) |
| `/fund`, `/fund/[id]`, `/fund/submit` | Homes, one home with its vote, offer a home |
| `/portfolio` | My share: put money in, take it out, collect rent and shares |
| `/kyc` | Become a member |
| `/learn` | How it works, privacy, what is not built yet |
| `/reference` | Settings, formulas and raw records |

`/demo`, `/governance`, `/invest`, `/rewards` and `/explain` redirect to their new places.

For local development without Docker:

```bash
cd frontend && npm ci && npm run dev
```

---

## Operating the local stack

```bash
docker compose --profile aztec up -d        # start
docker compose --profile aztec ps -a        # status; aztec-bootstrap should show "Exited (0)"
docker compose --profile aztec logs -f      # logs; add a service name to narrow them
docker compose --profile aztec down -v      # stop and delete all local chain data
```

Services: `aztec` (Anvil and the node in one container), `aztec-bootstrap`, `frontend`, `fsft-seed`.

Anvil holds the L1 state the node depends on. If the `aztec` container restarts, reset the whole stack with `down -v`.

After a contract change, recompile and deploy again:

```bash
./scripts/compile-contracts.sh
docker compose --profile aztec down -v && docker compose --profile aztec up -d
```

The frontend container serves a production build. For hot reload:

```bash
FRONTEND_DEV=1 docker compose --profile aztec up -d frontend
```

Useful settings, all optional: `GOVERNANCE_VOTING_WINDOW_BLOCKS` (12 in compose), `PXE_PROVER_ENABLED=true` for real client proofs, `FRONTEND_PORT`. Blocks are produced only when there is a transaction, so voting windows advance with activity, not with the clock.

To deploy to the public testnet, follow "Full testnet deploy" in [`CLAUDE.md`](CLAUDE.md).

---

## Testing

```bash
./scripts/aztec-test.sh                  # contract tests; needs the aztec toolchain
./scripts/aztec-test.sh housing_fund     # one contract
cd frontend && npm test                  # frontend unit tests
cd frontend && npm run typecheck
```

Both suites run in CI on pull requests and on pushes to `main`. The private flows are covered by end-to-end scripts that need the local stack: see [`scripts/e2e/README.md`](scripts/e2e/README.md).

---

## Troubleshooting

**The bootstrap exits with an error.** Run `docker compose --profile aztec logs aztec-bootstrap`. A message about missing or stale artifacts means `./scripts/compile-contracts.sh` has to run first.

**"Contract's public bytecode has not been transpiled".** The artifact came from `nargo compile`. Use `aztec compile` or `./scripts/compile-contracts.sh`.

**Every transaction fails with "Not enough balance for fee payer" after a dependency update.** The container kept its old packages. Run `docker compose --profile aztec up -d --build --force-recreate --renew-anon-volumes frontend fsft-seed`.

**API routes return 500 in live mode.** Check that the bootstrap exited with 0 and that `curl http://localhost:8080/status` answers.

---

## Project structure

```
contracts/            Noir contracts, plus vendor/aztec-standards
scripts/              Compile, deploy, seed and testnet scripts
scripts/e2e/          End-to-end tests of the private flows
frontend/src/app/     Pages and API routes
frontend/src/lib/     Simulation, server wallet, domain logic, unit tests
docs/                 Demo runbook, design notes, references
.agents/skills/       Skills for coding agents (sources in UPSTREAMS.md)
CLAUDE.md             Canonical guide: economic model, privacy model, UI rules
```

## License

[MIT](LICENSE)
