import type { GMUniverse } from "./universeTypes";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import { rankTeamDFACandidates } from "./rankTeamDFACandidates";
import { evaluateDFAPositionDepth } from "./evaluateDFAPositionDepth";
import { canSignFreeAgent } from "./canSignFreeAgent";

export function rankDFACandidatesForSigning(
  universe: GMUniverse,
  teamId: number,
  incomingPlayerId: number,
  incomingProjectedWar: number,
  projections: ReadonlyMap<number, PlayerWarProjection>
) {
  if (!Number.isFinite(incomingProjectedWar)) {
    throw new Error("Invalid incoming player projection.");
  }

  const incoming = universe.players.find(
    player => player.id === incomingPlayerId
  );

  if (!incoming) {
    throw new Error("Incoming player not found.");
  }

  if (!canSignFreeAgent(universe, incomingPlayerId).eligible) {
    throw new Error("Incoming player is not an eligible free agent.");
  }

  const rankings = rankTeamDFACandidates(
    universe,
    teamId,
    projections
  );

  const minimumWarUpgrade = 0.5;

  const evaluatedCandidates = rankings.candidates.map(
    candidate => {
      const depth = evaluateDFAPositionDepth(
        universe,
        teamId,
        candidate.playerId,
        incoming.position
      );

      const projectedWarUpgrade = Number(
        (
          incomingProjectedWar -
          candidate.projectedWar!
        ).toFixed(3)
      );

      const rejectionReasons: string[] = [];

      if (!depth.canRemovePlayer) {
        rejectionReasons.push(depth.reason);
      }

      if (projectedWarUpgrade < minimumWarUpgrade) {
        rejectionReasons.push(
          "Incoming player does not provide a sufficient projected upgrade."
        );
      }

      return {
        ...candidate,
        depth,
        projectedWarUpgrade,
        eligible: rejectionReasons.length === 0,
        rejectionReasons,
      };
    }
  );

  const eligibleCandidates = evaluatedCandidates
    .filter(candidate => candidate.eligible)
    .sort(
      (a, b) =>
        b.expendabilityScore - a.expendabilityScore ||
        b.projectedWarUpgrade - a.projectedWarUpgrade ||
        a.playerId - b.playerId
    );

  const rejectedCandidates = evaluatedCandidates.filter(
    candidate => !candidate.eligible
  );

  return {
    teamId,
    teamName: rankings.teamName,
    incomingPlayerId,
    incomingPlayerName: incoming.name,
    incomingPosition: incoming.position,
    incomingProjectedWar,
    minimumWarUpgrade,
    fortyManCount: rankings.fortyManCount,
    rosterSpaceRequired: Math.max(
      0,
      rankings.fortyManCount - 39
    ),
    evaluatedCount: evaluatedCandidates.length,
    eligibleCount: eligibleCandidates.length,
    rejectedCount: rejectedCandidates.length,
    protectedCount: rankings.protectedCount,
    eligibleCandidates,
    rejectedCandidates,
    protectedPlayers: rankings.protectedPlayers,
    preferredCandidate: eligibleCandidates[0] ?? null,
  };
}
