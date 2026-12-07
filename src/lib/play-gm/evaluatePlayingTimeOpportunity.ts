import { getPositionPlayingTimeCapacity } from "./getPositionPlayingTimeCapacity";

export type PlayingTimeOpportunityInput = {
  projectedWar: number;
  existingPositionWar: number;
  positionPlayerCount: number;
  position?: string;
};

export function evaluatePlayingTimeOpportunity(
  input: PlayingTimeOpportunityInput
) {
  const {
    projectedWar,
    existingPositionWar,
    positionPlayerCount,
    position,
  } = input;

  if (
    !Number.isFinite(projectedWar) ||
    !Number.isFinite(existingPositionWar) ||
    !Number.isFinite(positionPlayerCount) ||
    positionPlayerCount < 0
  ) {
    throw new Error("Invalid playing-time evaluation input.");
  }

  const averageCompetitorWar =
    positionPlayerCount > 0
      ? existingPositionWar / positionPlayerCount
      : 0;

  const performanceAdvantage =
    projectedWar - averageCompetitorWar;

  const positionCapacity =
    getPositionPlayingTimeCapacity(position ?? "");

  const depthPenalty = Math.min(
    30,
    Math.max(
      0,
      positionPlayerCount - positionCapacity
    ) * 8
  );

  const availableRoles = Math.max(
    0,
    positionCapacity - positionPlayerCount
  );

  const vacancyBonus =
    (availableRoles / positionCapacity) * 20;

  const playingTimeScore = Number(
    Math.max(
      0,
      Math.min(
        100,
        65 +
          performanceAdvantage * 12 -
          depthPenalty +
          vacancyBonus
      )
    ).toFixed(2)
  );

  const opportunity =
    playingTimeScore >= 85
      ? "excellent"
      : playingTimeScore >= 65
        ? "strong"
        : playingTimeScore >= 45
          ? "moderate"
          : "limited";

  return {
    playingTimeScore,
    opportunity,
    averageCompetitorWar,
    performanceAdvantage,
    depthPenalty,
    vacancyBonus,
    positionCapacity,
    availableRoles,
  };
}
