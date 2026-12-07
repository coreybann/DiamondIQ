import type { GMUniverse } from "./universeTypes";
import { getWaiverReportingPeriod } from "./getWaiverReportingPeriod";
import { getRepeatWaiverClaimRestrictions } from "./getRepeatWaiverClaimRestrictions";
import { selectWinningWaiverClaim } from "./selectWinningWaiverClaim";

export function selectFranchiseWinningWaiverClaim(
  universe: GMUniverse,
  recordId: string,
  referenceSeason: number,
  championshipSeasonStartDates: readonly string[]
) {
  const records = (universe.dfaRecords ?? []).filter(
    record => record.id === recordId
  );

  if (records.length !== 1) {
    throw new Error("Missing or duplicate DFA record.");
  }

  const record = records[0];

  if (record.status !== "on-waivers") {
    throw new Error("Player is not currently on waivers.");
  }

  const claims = (universe.waiverClaims ?? []).filter(
    claim =>
      claim.dfaRecordId === recordId &&
      claim.status === "pending"
  );

  for (const claim of claims) {
    if (
      claim.playerId !== record.playerId ||
      claim.originatingTeamId !== record.teamId
    ) {
      throw new Error("Waiver claim record inconsistency.");
    }
  }

  const claimingTeamIds = claims.map(
    claim => claim.claimingTeamId
  );

  const reportingPeriodStart = getWaiverReportingPeriod(
    universe.currentDate,
    championshipSeasonStartDates
  );

  const restrictedTeamIds = getRepeatWaiverClaimRestrictions(
    universe,
    record.playerId,
    claimingTeamIds,
    reportingPeriodStart
  );

  const selection = selectWinningWaiverClaim(
    record.teamId,
    claimingTeamIds,
    referenceSeason,
    universe.teamStandings ?? [],
    restrictedTeamIds
  );

  return {
    ...selection,
    recordId,
    playerId: record.playerId,
    reportingPeriodStart,
    restrictedTeamIds,
  };
}
