import { describe, expect, it } from "vitest";
import { countOf, isOverburdened, OVERBURDEN_DAYS, partOfAHouse, whatItBuys, yearsInLife } from "../everyday";

describe("everyday comparisons", () => {
  it("scale with the amount", () => {
    expect(whatItBuys(0.5)).toBe("less than an apple");
    expect(whatItBuys(25)).toBe("a takeaway dinner");
    expect(whatItBuys(5_000)).toBe("a month's rent");
    expect(partOfAHouse(1_000)).toBe("a front door");
  });

  it("reject amounts that make no sense", () => {
    expect(() => whatItBuys(Number.NaN)).toThrow();
    expect(() => whatItBuys(-1)).toThrow();
    expect(() => partOfAHouse(0)).toThrow();
    expect(() => yearsInLife(0)).toThrow();
  });

  it("count in words", () => {
    expect(countOf(1, "home")).toBe("one home");
    expect(countOf(3, "home")).toBe("three homes");
    expect(countOf(14, "person", "people")).toBe("14 people");
  });

  it("follow Eurostat: overburdened means more than 40% of income", () => {
    expect(isOverburdened(OVERBURDEN_DAYS)).toBe(false);
    expect(isOverburdened(OVERBURDEN_DAYS + 1)).toBe(true);
  });
});
