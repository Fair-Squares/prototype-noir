import { NextRequest, NextResponse } from "next/server";
import { isLiveModeEnabled } from "@/lib/aztecLive";
import {
  simDemoBuySellerHome,
  simDemoCloseVoteAndFund,
  simDemoCollectRent,
  simDemoCouncilApprovesSeller,
  simDemoMembersApproveSeller,
  simDemoOpenCouncilVote,
  simDemoTryHigherRent,
  simGetDemoSnapshot,
  simGetStoryHomes,
  simResetDemo,
} from "@/lib/simulationStore";
import { withDemoSession } from "@/lib/demoSession";

// The demo stories (/demo/*). SIMULATION ONLY: the shortcuts here stand in for
// other people's work (the housing council, voting members, the fund office) and
// for time passing — things that must never be one click away on a real network.
// Live mode answers 403 and the pages point to the regular app instead.

const LIVE_REFUSAL =
  "The demo stories run on the simulated network only. On the live network, use the regular app.";

function demoState() {
  return { snapshot: simGetDemoSnapshot(), homes: simGetStoryHomes() };
}

/** Every shortcut a story can take. Each returns the usual sim result, plus any
 *  extra fields the page needs. */
const ACTIONS = {
  reset: () => {
    simResetDemo();
    return { success: true };
  },
  fund_home: simDemoCloseVoteAndFund,
  collect_rent: simDemoCollectRent,
  seller_check: simDemoCouncilApprovesSeller,
  seller_vote: simDemoMembersApproveSeller,
  seller_buy: simDemoBuySellerHome,
  council_open_vote: simDemoOpenCouncilVote,
  try_higher_rent: () => ({ success: true, ...simDemoTryHigherRent() }),
} satisfies Record<string, () => { success: boolean; error?: string }>;

type DemoAction = keyof typeof ACTIONS;

function parseAction(value: unknown): DemoAction {
  if (typeof value === "string" && Object.hasOwn(ACTIONS, value)) return value as DemoAction;
  throw new Error(`Unknown demo action: ${String(value)}`);
}

async function handleGet() {
  if (isLiveModeEnabled()) {
    return NextResponse.json({ error: LIVE_REFUSAL }, { status: 403 });
  }
  return NextResponse.json({ ...demoState(), source: "simulation" });
}

async function handlePost(request: NextRequest) {
  if (isLiveModeEnabled()) {
    return NextResponse.json({ error: LIVE_REFUSAL }, { status: 403 });
  }

  let action: DemoAction;
  try {
    action = parseAction((await request.json()).action);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 400 }
    );
  }

  const result = ACTIONS[action]();
  if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ...result, ...demoState() });
}

export const GET = withDemoSession(handleGet);
export const POST = withDemoSession(handlePost);
