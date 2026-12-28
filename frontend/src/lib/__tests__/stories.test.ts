import { beforeEach, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { exampleProjectFor } from "../exampleProject";
import { STORY_PEOPLE } from "../people";
import {
  councilScore,
  deriveCouncilStage,
  deriveSellerStage,
  SELLER_PRICES,
  sellerStepIndex,
} from "../stories";
import {
  simCouncilReview,
  simDemoBuySellerHome,
  simDemoCouncilApprovesSeller,
  simDemoMembersApproveSeller,
  simDemoOpenCouncilVote,
  simDemoTryHigherRent,
  simGetProposals,
  simGetStoryHomes,
  simResetDemo,
  simSubmitListing,
} from "../simulationStore";

beforeEach(() => simResetDemo());

describe("the seller's story", () => {
  const stage = () => deriveSellerStage(simGetStoryHomes().seller.home);
  const offer = (price: number) =>
    simSubmitListing(simGetStoryHomes().seller.address, price, 1_100, "0xabc", "Terraced house — Dordrecht");

  it.each(SELLER_PRICES)("runs from offer to sale at %i euros", (price) => {
    expect(stage()).toBe("offer");
    expect(offer(price).success).toBe(true);
    expect(stage()).toBe("check");
    expect(simDemoCouncilApprovesSeller()).toEqual({ success: true });
    expect(stage()).toBe("vote");
    expect(simDemoMembersApproveSeller()).toMatchObject({ success: true });
    expect(stage()).toBe("buy");
    expect(simDemoBuySellerHome()).toEqual({ success: true });
    expect(stage()).toBe("sold");
    expect(sellerStepIndex("sold")).toBe(4);
  });

  it("refuses to skip a step", () => {
    expect(simDemoCouncilApprovesSeller().success).toBe(false);
    offer(SELLER_PRICES[0]);
    expect(simDemoMembersApproveSeller().success).toBe(false);
    expect(simDemoBuySellerHome().success).toBe(false);
  });
});

describe("the housing council's story", () => {
  it("hands an approved home to the members with a rent ceiling", () => {
    const { council } = simGetStoryHomes();
    expect(deriveCouncilStage(council.home)).toBe("review");
    simCouncilReview(council.address, council.home.listingId, "approve", 80);
    expect(simDemoOpenCouncilVote()).toEqual({ success: true });

    const { home } = simGetStoryHomes().council;
    expect(deriveCouncilStage(home)).toBe("handed_over");
    const proposal = simGetProposals().find((p) => p.id === home.proposalId);
    expect(proposal?.covenant).toMatchObject({ isSet: true });
  });

  it("stops at one no", () => {
    const { council } = simGetStoryHomes();
    simCouncilReview(council.address, council.home.listingId, "reject");
    expect(deriveCouncilStage(simGetStoryHomes().council.home)).toBe("turned_down");
    expect(simDemoOpenCouncilVote().success).toBe(false);
  });

  it("turns answers into a score", () => {
    expect(councilScore(["yes", "yes", "yes"])).toBe(100);
    expect(councilScore(["yes", "unsure", "no"])).toBe(50);
    expect(() => councilScore([])).toThrow();
  });
});

describe("the home seeker's story", () => {
  it("shows a real refusal when the rent goes above the ceiling", () => {
    expect(simDemoTryHigherRent()).toEqual({ refused: true });
  });
});

describe("the people on the street", () => {
  it("each have a page behind their door", () => {
    for (const person of STORY_PEOPLE) {
      const page = fileURLToPath(new URL(`../../app${person.href}/page.tsx`, import.meta.url));
      expect(existsSync(page), person.href).toBe(true);
    }
  });
});

describe("the example project", () => {
  it("belongs to the seeded home, and its payers add up", () => {
    const seeded = simGetProposals().find((p) => p.id === 0);
    if (!seeded) throw new Error("The seeded home is missing");
    const project = exampleProjectFor(seeded);
    expect(project).not.toBeNull();
    expect(project?.payers.reduce((sum, p) => sum + p.parts, 0)).toBe(100);
  });

  it("is never made up for another home", () => {
    expect(exampleProjectFor({ title: "Warmer flats — Rotterdam" })).toBeNull();
  });
});
