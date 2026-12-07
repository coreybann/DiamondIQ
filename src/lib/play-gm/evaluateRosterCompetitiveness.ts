import { evaluateTeamCompetitiveness } from "./evaluateTeamCompetitiveness";
import type { TeamPositionStrength } from "./evaluateTeamPositionStrength";

export function evaluateRosterCompetitiveness(
  strength: TeamPositionStrength
) {
  const totalPlayers = strength.positions.reduce(
    (sum, position) => sum + position.playerCount,
    0
  );

  const missingProjections = strength.positions.reduce(
    (sum, position) => sum + position.missingProjections,
    0
  );

  const playersWithProjections =
    totalPlayers - missingProjections;

  const projectionCoveragePercent =
    totalPlayers > 0
      ? Number(
          (
            (playersWithProjections / totalPlayers) * 100
          ).toFixed(2)
        )
      : 0;

  const competitiveness = evaluateTeamCompetitiveness({
    totalProjectedWar: strength.totalProjectedWar,
    projectionCoveragePercent,
  });

  return {
    teamId: strength.teamId,
    teamName: strength.teamName,
    totalProjectedWar: strength.totalProjectedWar,
    totalPlayers,
    playersWithProjections,
    missingProjections,
    ...competitiveness,
  };
}
