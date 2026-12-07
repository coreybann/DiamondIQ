import type { GMUniverse } from "./universeTypes";
import { getSeasonalRosterLimits } from "./getSeasonalRosterLimits";
import { evaluateActiveRosterEligibility } from "./evaluateActiveRosterEligibility";
import { isRosterPitcher } from "./isRosterPitcher";

export function evaluateSeasonalRosterActivation(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  openingDay: string,
  regularSeasonEnd: string
) {
  const limits = getSeasonalRosterLimits(
    universe.currentDate,
    openingDay,
    regularSeasonEnd
  );

  const eligibility = evaluateActiveRosterEligibility(
    universe,
    teamId,
    playerId,
    limits.activeRosterLimit
  );

  if (!eligibility.eligible) {
    return eligibility;
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  )!;

  if (
    limits.enforceRegularSeasonLimits &&
    isRosterPitcher(player.position)
  ) {
    const pitcherCount = universe.players.filter(
      entry =>
        entry.organizationId === teamId &&
        entry.onActiveRoster &&
        isRosterPitcher(entry.position)
    ).length;

    if (pitcherCount >= limits.pitcherLimit) {
      return {
        eligible: false,
        reason: "The active roster pitcher limit has been reached.",
      };
    }
  }

  return eligibility;
}
