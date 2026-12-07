import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import { rankDFACandidatesForSigning } from "./rankDFACandidatesForSigning";

export function evaluateAIRosterSpace(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  incomingPlayerId: number,
  incomingProjectedWar: number,
  projections: ReadonlyMap<number, PlayerWarProjection>
) {
  if (!universe.teams.some(team => team.id === humanTeamId)) {
    throw new Error("Human-controlled organization not found.");
  }

  const team = universe.teams.find(
    team => team.id === teamId
  );

  if (!team) {
    throw new Error("Organization not found.");
  }

  const fortyManCount = universe.players.filter(
    player =>
      player.organizationId === teamId &&
      player.onFortyMan
  ).length;

  const availableRosterSpots = Math.max(
    0,
    40 - fortyManCount
  );

  const rosterSpaceRequired = Math.max(
    0,
    fortyManCount - 39
  );

  const base = {
    teamId,
    incomingPlayerId,
    fortyManCount,
    availableRosterSpots,
    rosterSpaceRequired,
  };

  if (
    !isManagementActionAuthorized(
      universe,
      humanTeamId,
      teamId,
      "freeAgentSignings",
      "ai"
    ) ||
    (
      rosterSpaceRequired &&
      !isManagementActionAuthorized(
        universe,
        humanTeamId,
        teamId,
        "rosterManagement",
        "ai"
      )
    )
  ) {
    return {
      ...base,
      canAccommodateSigning: false,
      requiresDFA: false,
      approvedCandidate: null,
      rankings: null,
      reason: "Human-controlled organization requires manual roster management.",
    };
  }

  const rankings = rankDFACandidatesForSigning(
    universe,
    teamId,
    incomingPlayerId,
    incomingProjectedWar,
    projections
  );

  if (availableRosterSpots > 0) {
    return {
      ...base,
      canAccommodateSigning: true,
      requiresDFA: false,
      approvedCandidate: null,
      rankings: null,
      reason: "Organization already has available roster space.",
    };
  }

  if (rosterSpaceRequired > 1) {
    return {
      ...base,
      canAccommodateSigning: false,
      requiresDFA: false,
      approvedCandidate: null,
      rankings: null,
      reason: "Multiple roster moves are required before signing.",
    };
  }

  if (!rankings.preferredCandidate) {
    return {
      ...base,
      canAccommodateSigning: false,
      requiresDFA: false,
      approvedCandidate: null,
      rankings,
      reason: "No suitable DFA candidate satisfies roster protection requirements.",
    };
  }

  return {
    ...base,
    canAccommodateSigning: true,
    requiresDFA: true,
    approvedCandidate: rankings.preferredCandidate,
    rankings,
    reason: "Suitable DFA candidate identified to accommodate signing.",
  };
}
