import { beforeEach, describe, expect, it } from "vitest";
import {
  SIM_ACCOUNTS,
  simDeposit,
  simGetDepositLots,
  simGetPortfolio,
  simResetDemo,
  simSetKYCVerified,
  simWithdraw,
} from "../simulationStore";

const newcomer = SIM_ACCOUNTS[4].address;

describe("putting money in and taking it out", () => {
  beforeEach(() => {
    simResetDemo();
    simSetKYCVerified(newcomer);
  });

  it("lists a first deposit once", () => {
    expect(simDeposit(newcomer, 1_000).success).toBe(true);
    expect(simGetDepositLots(newcomer)).toEqual([1_000]);
  });

  it("leaves nothing behind when everything is taken out", () => {
    const before = simGetPortfolio(newcomer).eurBalance;
    simDeposit(newcomer, 1_000);
    simDeposit(newcomer, 500);
    expect(simWithdraw(newcomer, 500).success).toBe(true);
    expect(simWithdraw(newcomer, 1_000).success).toBe(true);
    expect(simGetDepositLots(newcomer)).toEqual([]);
    expect(simGetPortfolio(newcomer).eurBalance).toBe(before);
  });
});
