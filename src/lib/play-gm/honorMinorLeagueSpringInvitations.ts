import type { GMUniverse } from "./universeTypes";

import {
  inviteSpringTrainingPlayer,
} from "./inviteSpringTrainingPlayer";

export function honorMinorLeagueSpringInvitations(
  universe: GMUniverse
): GMUniverse {
  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    universe.currentDate > spring.endDate
  ) {
    return universe;
  }

  let updated = universe;

  const candidates = universe.players.filter(player =>
    player.organizationId !== null &&
    player.rosterStatus === "minor-league" &&
    !player.onFortyMan &&
    !player.onActiveRoster &&
    player.minorLeagueContract?.status === "active" &&
    player.minorLeagueContract.teamId === player.organizationId &&
    player.minorLeagueContract.startSeason <= universe.season &&
    player.minorLeagueContract.endSeason >= universe.season &&
    player.minorLeagueContract.nonRosterInvitation &&
    !(universe.dfaRecords ?? []).some(
      record =>
        record.playerId === player.id &&
        record.resolvedDate === null
    )
  );

  for (const player of candidates) {
    const teamId = player.organizationId!;

    const team = updated.teams.find(
      entry => entry.id === teamId
    );

    if (!team?.playerIds.includes(player.id)) continue;

    const camp = updated.springTraining?.camps.find(
      entry => entry.teamId === teamId
    );

    if (
      !camp ||
      camp.openingDayRosterFinalized ||
      camp.roster.some(entry => entry.playerId === player.id)
    ) continue;

    updated = inviteSpringTrainingPlayer(
      updated,
      teamId,
      player.id
    );
  }

  return updated;
}
