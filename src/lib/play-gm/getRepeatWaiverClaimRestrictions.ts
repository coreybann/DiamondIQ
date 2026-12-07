import type { GMUniverse } from "./universeTypes";
import { getMLBTeamLeague } from "./getMLBTeamLeague";

export function getRepeatWaiverClaimRestrictions(
  universe: GMUniverse,
  playerId: number,
  claimingTeamIds: readonly number[],
  reportingPeriodStart: string
): number[] {
  function validateDate(value: string): void {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value
    ) {
      throw new Error("Invalid waiver history date.");
    }
  }

  validateDate(universe.currentDate);
  validateDate(reportingPeriodStart);

  if (reportingPeriodStart > universe.currentDate) {
    throw new Error("Reporting period cannot begin in the future.");
  }

  if (!universe.players.some(player => player.id === playerId)) {
    throw new Error("Player not found.");
  }

  const claimingTeams = new Set(claimingTeamIds);

  if (claimingTeams.size !== claimingTeamIds.length) {
    throw new Error("Duplicate claiming organizations.");
  }

  for (const teamId of claimingTeams) {
    getMLBTeamLeague(teamId);

    if (!universe.teams.some(team => team.id === teamId)) {
      throw new Error("Claiming organization not found.");
    }
  }

  const restricted = new Set<number>();

  for (const claim of universe.waiverClaims ?? []) {
    if (
      claim.playerId !== playerId ||
      claim.status !== "awarded" ||
      !claimingTeams.has(claim.claimingTeamId)
    ) {
      continue;
    }

    if (!claim.resolvedDate) {
      throw new Error("Awarded claim is missing its resolution date.");
    }

    validateDate(claim.resolvedDate);
    validateDate(claim.submittedDate);

    if (
      claim.resolvedDate > universe.currentDate ||
      claim.resolvedDate < claim.submittedDate
    ) {
      throw new Error("Invalid historical waiver award date.");
    }

    if (claim.resolvedDate >= reportingPeriodStart) {
      restricted.add(claim.claimingTeamId);
    }
  }

  return [...restricted].sort((a, b) => a - b);
}
