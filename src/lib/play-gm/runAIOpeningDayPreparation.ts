import {
  getAutomaticManagementTeamIds,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";
import { recommendOpeningDayRoster } from "./recommendOpeningDayRoster";
import { selectMinorLeagueContract } from "./selectMinorLeagueContract";
import { activateRosterPlayer } from "./activateRosterPlayer";
import { reassignSpringTrainingPlayer } from "./reassignSpringTrainingPlayer";
import { finalizeOpeningDayRoster } from "./finalizeOpeningDayRoster";

export function runAIOpeningDayPreparation(
  universe: GMUniverse,
  humanTeamId: number,
  projections: ReadonlyMap<number, {
    projectedWar: number;
  }>
) {
  let current = universe;

  const summary = {
    teamsProcessed: 0,
    playersActivated: 0,
    playersReassigned: 0,
    teamsFinalized: 0,
    teamsRequiringReview: 0,
  };

  const reviews: {
    teamId: number;
    reason: string;
  }[] = [];

  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    spring.status !== "active" ||
    universe.currentDate < spring.startDate ||
    universe.currentDate >= spring.endDate
  ) {
    return { universe: current, summary, reviews };
  }

  if (!universe.teams.some(team => team.id === humanTeamId)) {
    throw new Error("Invalid human-controlled organization.");
  }

  const automaticTeamIds = new Set(
    getAutomaticManagementTeamIds(
      universe,
      humanTeamId,
      "rosterManagement"
    )
  );

  for (const team of universe.teams) {
    if (
      !automaticTeamIds.has(team.id)
    ) continue;

    const camp = current.springTraining?.camps.find(
      entry => entry.teamId === team.id
    );

    if (!camp || camp.openingDayRosterFinalized) continue;

    summary.teamsProcessed++;

    const recommendation = recommendOpeningDayRoster(
      current,
      team.id,
      projections
    );

    const recommendedIds = new Set(
      recommendation.recommendedPlayerIds
    );

    const isPitcher = (position: string) =>
      ["P", "SP", "RP", "CP"].includes(
        position.toUpperCase()
      );

    for (const playerId of recommendation.recommendedPlayerIds) {
      const player = current.players.find(
        entry => entry.id === playerId
      );

      if (!player || player.onActiveRoster) continue;

      const active = current.players.filter(
        entry =>
          entry.organizationId === team.id &&
          entry.onActiveRoster
      );

      if (active.length >= 26) break;

      if (
        isPitcher(player.position) &&
        active.filter(entry =>
          isPitcher(entry.position)
        ).length >= 13
      ) {
        continue;
      }

      try {
        const activationUniverse =
          !player.onFortyMan &&
          player.minorLeagueContract?.status === "active"
            ? selectMinorLeagueContract(
                current,
                team.id,
                playerId
              )
            : current;

        current = activateRosterPlayer(
          activationUniverse,
          team.id,
          playerId,
          26
        );

        summary.playersActivated++;
      } catch (error) {
        reviews.push({
          teamId: team.id,
          reason: error instanceof Error
            ? error.message
            : "Roster activation failed.",
        });
      }
    }

    for (const entry of camp.roster) {
      if (
        entry.status !== "in-camp" ||
        entry.invitationType !== "non-roster" ||
        recommendedIds.has(entry.playerId)
      ) {
        continue;
      }

      try {
        current = reassignSpringTrainingPlayer(
          current,
          team.id,
          entry.playerId
        );

        summary.playersReassigned++;
      } catch (error) {
        reviews.push({
          teamId: team.id,
          reason: error instanceof Error
            ? error.message
            : "Camp reassignment failed.",
        });
      }
    }

    try {
      current = finalizeOpeningDayRoster(
        current,
        team.id
      );

      summary.teamsFinalized++;
    } catch (error) {
      summary.teamsRequiringReview++;

      reviews.push({
        teamId: team.id,
        reason: error instanceof Error
          ? error.message
          : "Opening Day finalization failed.",
      });
    }
  }

  return {
    universe: current,
    summary,
    reviews,
  };
}
