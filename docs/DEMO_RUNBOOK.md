# Demo runbook

Goal: after a few minutes, someone who knows nothing about investing or technology can say what
Fair Squares does and what it would mean for them.

Fair Squares is technology-agnostic. Aztec and Noir are what this prototype uses, not what Fair
Squares is. Lead with homes and people.

## The one rule

The screens show data the demo fund really holds, or an example that is called an example. Never
promise a return, never quote a rent reduction, and say that the money and homes are made up.

## Start it

```bash
./scripts/dev.sh demo      # needs Node 24, no Docker
```

Open http://localhost:3000. Every visitor has their own fund, kept in their browser for a day, so
several people can try it at the same time.

## Pick the door that fits your audience

| Audience | Door | The moment to pause on |
|---|---|---|
| Savers, members of a cooperative | Sofie, "I have some savings" | One person, one vote. Others see the count, never the choice. |
| Residents, tenants' groups | Amira, "We need a home" | Ask for a higher rent and the fund refuses. |
| Owners, municipalities | Henk, "I'm selling my house" | The members vote on the price, so nobody can change it later. |
| Housing professionals | Samir, "I check the homes" | One no from the council stops a purchase. |

Each story takes a few minutes and has one decision per screen. Buttons such as **Skip to the
result** stand in for waiting and for other people. Voting no is a real choice: the home isn't
bought. **Start over** resets the whole demo fund.

Afterwards, **Homes** and **My share** show the same fund with everything the visitor just did.
Switch person at the top right. **How it works** answers the usual questions, including what the
technology can't do and what isn't built yet.

## On the full stack

```bash
./scripts/dev.sh up        # local network, contracts, frontend and seed data
```

The stories only exist in the simulation. On a local network, use Homes and My share. The seed
(`scripts/seed-fsft.sh`) puts 10,000 in for each of three accounts and buys one home for 20,000,
so the fund still has free money to show. Its title connects it to the background in
`frontend/src/lib/exampleProject.ts`. The accounts end up with 16,000, 2,000 and 2,000 shares.

## Journey walkthrough (sim mode, verified 2026-07-12)

The full published journey, driven over the API against `npm run start` (sim mode,
no Aztec needed). Each step below was executed and verified end-to-end:

1. Roles: `POST /api/kyc/register` with `journeyRoles: ["property_owner"]` (owner)
   and `["council"]` (council member).
2. Onboard: `POST /api/property/listings` — ask €250,000, market rent €1,200/mo,
   dossier hash. Listing appears as "submitted".
3. Council: `POST /api/governance/council` approve with quality score 82.
4. Vote: `POST /api/governance/proposals` `create_from_listing` (ask inherited),
   `set_covenant` 350 bps / 20 yr (within the 20% baseline: €729 ≤ €960),
   two investor votes, then `finalize` after the window — the proposal
   auto-enqueues for funding (queue shows score 82, discount €231, fundable).
5. Match: `POST /api/fund/queue` `match_next` — funds the proposal, records the
   acquisition at the ask, syncs the covenant, opens the distribution.
6. Enforcement: `GET /api/fund/rent?propertyId=N` reports the €729/mo cap;
   posting €800 rent is rejected with the ceiling message, €700 is accepted.
7. Returns: `POST /api/governance/claim` mints the investor's FSFT share;
   `/api/portfolio` reflects the holding, allocation, and rent earnings.
8. Pages `/`, `/fund`, `/fund/submit` and `/portfolio` all render.
