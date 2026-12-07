import { synchronizeRuleFiveWaiverDisposition } from "./resolveRuleFiveRosterObligation";
import type { GMUniverse } from "./universeTypes";
import { evaluateWaiverWindow } from "./evaluateWaiverWindow";
import { validateWaiverClaimAward } from "./validateWaiverClaimAward";
import { selectWaiverPrioritySeason } from "./selectWaiverPrioritySeason";
import { selectFranchiseWinningWaiverClaim } from "./selectFranchiseWinningWaiverClaim";
import { awardWaiverClaim } from "./awardWaiverClaim";
import { clearPlayerWaivers } from "./clearPlayerWaivers";

export type GMWaiverResolutionResult = {
  universe: GMUniverse;
  recordId: string;
  playerId: number;
  status:
    | "waiting"
    | "no-claims"
    | "awarded"
    | "unresolved-tie"
    | "requires-review"
    | "already-resolved";
  winningTeamId: number | null;
  winningClaimId: string | null;
  pendingClaimCount: number;
  reason: string;
};

export function resolveWaiverClaims(
  universe: GMUniverse,
  recordId: string,
  regularSeasonOpeningDate: string,
  championshipSeasonStartDates: readonly string[]
): GMWaiverResolutionResult {
  const records = (universe.dfaRecords ?? []).filter(
    entry => entry.id === recordId
  );

  if (records.length !== 1) {
    throw new Error("Missing or duplicate DFA record.");
  }

  const record = records[0];

  const pendingClaims = (universe.waiverClaims ?? []).filter(
    claim =>
      claim.dfaRecordId === recordId &&
      claim.status === "pending"
  );

  const base = {
    universe,
    recordId,
    playerId: record.playerId,
    winningTeamId: null,
    winningClaimId: null,
    pendingClaimCount: pendingClaims.length,
  };

  if (record.status === "cleared-waivers") {
    return {
      ...base,
      status: "already-resolved",
      reason: "Waivers already cleared; final DFA disposition remains pending.",
    };
  }

  if (
    record.status !== "pending" &&
    record.status !== "on-waivers"
  ) {
    return {
      ...base,
      status: "already-resolved",
      reason: "DFA record has already been resolved.",
    };
  }

  const window = evaluateWaiverWindow(
    record,
    universe.currentDate
  );

  if (!window.readyForResolution) {
    return {
      ...base,
      status: "waiting",
      reason: "Waiver period is not ready for resolution.",
    };
  }

  if (pendingClaims.length === 0) {
    const updated = clearPlayerWaivers(
      universe,
      recordId
    );

    return {
      ...base,
      universe: synchronizeRuleFiveWaiverDisposition(updated, recordId),
      status: "no-claims",
      reason: "Player cleared waivers and awaits final DFA disposition.",
    };
  }

  for (const claim of pendingClaims) {
    const validation = validateWaiverClaimAward(
      universe,
      claim.id
    );

    if (!validation.eligible) {
      return {
        ...base,
        status: "requires-review",
        reason: validation.reason,
      };
    }
  }

  const priority = selectWaiverPrioritySeason(
    universe.currentDate,
    universe.season,
    regularSeasonOpeningDate
  );

  const selection = selectFranchiseWinningWaiverClaim(
    universe,
    record.id,
    priority.referenceSeason,
    championshipSeasonStartDates
  );

  if (
    selection.status !== "winner" ||
    selection.winningTeamId === null
  ) {
    return {
      ...base,
      status: "unresolved-tie",
      reason: "Winning waiver priority could not be established.",
    };
  }

  const winningClaim = pendingClaims.find(
    claim =>
      claim.claimingTeamId === selection.winningTeamId
  )!;

  const updated = awardWaiverClaim(
    universe,
    winningClaim.id,
    regularSeasonOpeningDate,
    championshipSeasonStartDates
  );

  return {
    ...base,
    universe: updated,
    status: "awarded",
    winningTeamId: winningClaim.claimingTeamId,
    winningClaimId: winningClaim.id,
    reason: "Winning waiver claim successfully awarded.",
  };
}
