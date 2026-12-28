import { NextRequest, NextResponse } from "next/server";
import { isLiveModeEnabled } from "@/lib/aztecLive";
import { simSetRorConfig, simSetAcquisitionValue } from "@/lib/simulationStore";
import { withDemoSession } from "@/lib/demoSession";
import { getAztecTxOutcome } from "@/lib/txHash";

/**
 * POST /api/fund/ror — admin config for the capped-return parameters: the
 * fund-level Return on Rent (`set_ror_bps`) and, optionally, a property's
 * acquisition value (`set_acquisition_value`). Rent = ROR × acquisition value.
 * Sim: sets the in-memory ROR (+ acquisition). Live: admin-only contract calls
 * (the contract enforces admin / admin-or-keeper). Used by scripts/seed-fsft.sh.
 *
 * J4 note: properties funded through the matching queue already carry
 * acquisition = the winning ask (match_next writes it). Passing
 * propertyId/acquisitionValue here OVERWRITES that matched value — this is the
 * explicit admin override path, not the default way acquisitions get set.
 *
 * Body: { rorBps: number, propertyId?: number, acquisitionValue?: number,
 *         accountIndex?: number, address?: string }
 */
async function handlePost(request: NextRequest) {
  const { rorBps, propertyId, acquisitionValue, accountIndex = 0, address } = await request.json();
  const bps = Number(rorBps);
  if (!Number.isInteger(bps) || bps < 0 || bps > 10000) {
    return NextResponse.json({ error: "rorBps must be an integer in [0, 10000]" }, { status: 400 });
  }
  const hasAcq =
    propertyId !== undefined && acquisitionValue !== undefined &&
    Number.isInteger(Number(propertyId)) && Number(propertyId) >= 0 && Number(acquisitionValue) >= 0;

  // ── Simulation mode ──────────────────────────────────────────────────────
  if (!isLiveModeEnabled()) {
    const result = simSetRorConfig(bps);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    // Parity with the live branch below: the same request that sets ROR may
    // record an acquisition value (previously silently ignored in sim, which
    // left the covenant ceiling unenforceable).
    if (hasAcq) {
      const acqResult = simSetAcquisitionValue(Number(propertyId), Number(acquisitionValue));
      if (!acqResult.success) return NextResponse.json({ error: acqResult.error }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      message: `Set ROR to ${(bps / 100).toFixed(2)}%${hasAcq ? ` + acquisition value for property ${propertyId}` : ""} (simulation)`,
      txHash: `sim_ror_${Date.now()}`,
    });
  }

  // ── Live mode: set_ror_bps (+ optional set_acquisition_value) ──────────────
  try {
    const { getTestAccount } = await import("@/lib/serverWallet");
    const { Contract } = await import("@aztec-labs/aztec.js/contracts");
    const { loadContractArtifact } = await import("@aztec-labs/aztec.js/abi");
    const { AztecAddress } = await import("@aztec-labs/aztec.js/addresses");
    const { loadGeneratedArtifactJson } = await import("@/lib/artifactLoader");

    const housingFundAddr = process.env.NEXT_PUBLIC_HOUSING_FUND_ADDRESS ?? "";
    if (!housingFundAddr) {
      return NextResponse.json({ error: "NEXT_PUBLIC_HOUSING_FUND_ADDRESS not set" }, { status: 500 });
    }
    const account = await getTestAccount(accountIndex);
    if (address && address.toLowerCase() !== account.address.toLowerCase()) {
      return NextResponse.json({ error: "address must match selected account" }, { status: 400 });
    }

    const HfJson = await loadGeneratedArtifactJson("housing_fund-HousingFund.json");
    const hfArtifact = loadContractArtifact(HfJson as Parameters<typeof loadContractArtifact>[0]);
    const hfContract = await Contract.at(AztecAddress.fromStringUnsafe(housingFundAddr), hfArtifact, account.wallet);
    const from = AztecAddress.fromStringUnsafe(account.address);

    const rorReceipt = await hfContract.methods.set_ror_bps(BigInt(bps)).send({ from });
    // Both calls are admin-gated public functions that can revert post-mining —
    // inspect each receipt, never report a reverted config change as applied.
    const rorMeta = getAztecTxOutcome(rorReceipt);
    if (rorMeta.reverted) {
      return NextResponse.json(
        { error: `set_ror_bps was mined but reverted on-chain: ${rorMeta.error ?? "no revert reason in receipt"}` },
        { status: 409 }
      );
    }

    let acqTxHash: string | null = null;
    if (hasAcq) {
      const acqReceipt = await hfContract.methods
        .set_acquisition_value(Number(propertyId), BigInt(Number(acquisitionValue)))
        .send({ from });
      const acqOutcome = getAztecTxOutcome(acqReceipt);
      if (acqOutcome.reverted) {
        return NextResponse.json(
          {
            error: `ROR was set, but set_acquisition_value reverted on-chain: ${acqOutcome.error ?? "no revert reason in receipt"}`,
            txHash: rorMeta.txHash,
          },
          { status: 409 }
        );
      }
      acqTxHash = acqOutcome.txHash;
    }

    return NextResponse.json({
      success: true,
      message: `Set ROR to ${(bps / 100).toFixed(2)}%${hasAcq ? ` + acquisition value for property ${propertyId}` : ""}`,
      txHash: rorMeta.txHash,
      acquisitionTxHash: acqTxHash,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[fund/ror]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export const POST = withDemoSession(handlePost);
