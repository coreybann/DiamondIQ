import type { GMUniverse } from "./universeTypes";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import { evaluatePlayerExpendability } from "./evaluatePlayerExpendability";

export function rankTeamDFACandidates(
  universe: GMUniverse,
  teamId: number,
  projections: ReadonlyMap<number, PlayerWarProjection>
) {
  const team = universe.teams.find(
    team => team.id === teamId
  );

  if (!team) {
    throw new Error("Organization not found.");
  }

  const roster = universe.players.filter(
    player =>
      player.organizationId === teamId &&
      team.playerIds.includes(player.id) &&
      player.onFortyMan &&
      player.rosterStatus !== "designated-for-assignment"
  );

  const evaluated = roster.map(player => {
    const projectedWar =
      projections.get(player.id)?.projectedWar ?? null;

    const evaluation = evaluatePlayerExpendability(
      player,
      projectedWar
    );

    const protectionReasons: string[] = [];

    if (projectedWar === null) {
      protectionReasons.push(
        "Missing performance projection."
      );
    }

    if (projectedWar !== null && projectedWar >= 1.5) {
      protectionReasons.push(
        "Valuable projected MLB contributor."
      );
    }

    if (evaluation.futureValue >= 70) {
      protectionReasons.push(
        "High-value prospect."
      );
    }

    if (player.age === null) {
      protectionReasons.push(
        "Unknown player age."
      );
    } else if (player.age <= 24) {
      protectionReasons.push(
        "Young player with development potential."
      );
    }

    if (player.rosterStatus === "injured") {
      protectionReasons.push(
        "Player currently injured."
      );
    }

    if (evaluation.expendabilityScore < 65) {
      protectionReasons.push(
        "Insufficient expendability score."
      );
    }

    return {
      ...evaluation,
      teamId,
      rosterStatus: player.rosterStatus,
      onActiveRoster: player.onActiveRoster,
      protected: protectionReasons.length > 0,
      protectionReasons,
    };
  });

  const rankedPlayers = evaluated.sort(
    (a, b) =>
      b.expendabilityScore - a.expendabilityScore ||
      a.playerId - b.playerId
  );

  const candidates = rankedPlayers.filter(
    player => !player.protected
  );

  const protectedPlayers = rankedPlayers.filter(
    player => player.protected
  );

  return {
    teamId,
    teamName: team.name,
    fortyManCount: roster.length,
    evaluatedCount: rankedPlayers.length,
    candidateCount: candidates.length,
    protectedCount: protectedPlayers.length,
    rankedPlayers,
    candidates,
    protectedPlayers,
    preferredCandidate: candidates[0] ?? null,
  };
}
