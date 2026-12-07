import type {
  GMUniverse,
} from "./universeTypes";

import {
  GM_MINOR_LEAGUE_LEVELS,
  type GMMinorLeagueLevel,
} from "./minorLeagueSimulationTypes";

import {
  projectMinorLeaguePerformance,
} from "./projectMinorLeaguePerformance";

import {
  isMinorLeaguePlayerAvailable,
} from "./allocateMinorLeaguePlayingTime";

import {
  calculateMinorLeagueBattingRates,
} from "./simulateMinorLeagueHitting";

import {
  calculateMinorLeaguePitchingRates,
} from "./simulateMinorLeaguePitching";

export type GMMinorLeagueMovement =
  | "promote"
  | "retain"
  | "demote"
  | "mlb-consideration";

export type GMMinorLeagueMovementRecommendation = {
  playerId: number;
  organizationId: number;
  currentLevel: GMMinorLeagueLevel;
  recommendedLevel: GMMinorLeagueLevel | "MLB";
  recommendation: GMMinorLeagueMovement;
  currentAbility: number;
  relativeAbility: number;
  performanceScore: number | null;
  sufficientSample: boolean;
  confidence: "low" | "medium" | "high";
  reasons: string[];
};

export function evaluateMinorLeagueMovement(
  universe: GMUniverse,
  playerId: number
): GMMinorLeagueMovementRecommendation | null {
  const state = universe.minorLeagueSimulation;

  if (!state || state.season !== universe.season) {
    return null;
  }

  const assignment = state.assignments.find(
    record => record.playerId === playerId
  );

  const player = universe.players.find(
    record => record.id === playerId
  );

  if (
    !assignment ||
    !player ||
    player.organizationId !== assignment.organizationId ||
    assignment.assignedDate > universe.currentDate ||
    !isMinorLeaguePlayerAvailable(universe, player)
  ) {
    return null;
  }

  const level = assignment.level;

  const projection =
    projectMinorLeaguePerformance(player, level);

  const statistics = state.statistics.find(
    record =>
      record.playerId === playerId &&
      record.organizationId === assignment.organizationId &&
      record.level === level &&
      record.season === universe.season
  );

  const result: GMMinorLeagueMovementRecommendation = {
    playerId,
    organizationId: assignment.organizationId,
    currentLevel: level,
    recommendedLevel: level,
    recommendation: "retain",
    currentAbility: projection.currentAbility,
    relativeAbility: projection.relativeAbility,
    performanceScore: null,
    sufficientSample: false,
    confidence: "low",
    reasons: [],
  };

  const scores: number[] = [];

  let strongSample = false;

  if (
    projection.hitting &&
    statistics?.batting &&
    statistics.batting.plateAppearances >= 100
  ) {
    const rates =
      calculateMinorLeagueBattingRates(
        statistics.batting
      );

    if (rates.ops !== null) {
      scores.push(
        Math.max(
          0,
          Math.min(100, 50 + (rates.ops - 0.720) * 100)
        )
      );
    }

    if (statistics.batting.plateAppearances >= 200) {
      strongSample = true;
    }
  }

  if (
    projection.pitching &&
    statistics?.pitching &&
    statistics.pitching.outsRecorded >= 90
  ) {
    const rates =
      calculateMinorLeaguePitchingRates(
        statistics.pitching
      );

    if (rates.era !== null && rates.whip !== null) {
      scores.push(
        Math.max(
          0,
          Math.min(
            100,
            50 +
            (4.35 - rates.era) * 10 +
            (1.35 - rates.whip) * 15
          )
        )
      );
    }

    if (statistics.pitching.outsRecorded >= 180) {
      strongSample = true;
    }
  }

  if (scores.length === 0) {
    result.reasons.push(
      "Insufficient statistical sample at current level."
    );

    return result;
  }

  result.sufficientSample = true;

  result.confidence =
    strongSample ? "high" : "medium";

  result.performanceScore =
    Math.round(
      scores.reduce((sum, score) => sum + score, 0) /
      scores.length * 100
    ) / 100;

  const levelIndex =
    GM_MINOR_LEAGUE_LEVELS.indexOf(level);

  const ageAdjustment =
    player.age !== null &&
    Number.isFinite(player.age) &&
    player.age >= 25
      ? 3
      : 0;

  const promotionThreshold =
    65 - ageAdjustment;

  const assignmentDays = (
    Date.parse(universe.currentDate + "T00:00:00Z") -
    Date.parse(assignment.assignedDate + "T00:00:00Z")
  ) / 86400000;

  if (
    !Number.isFinite(assignmentDays) ||
    assignmentDays < 21
  ) {
    result.reasons.push(
      "Allow more time at the current competition level."
    );

    return result;
  }

  if (
    result.performanceScore >= promotionThreshold &&
    result.relativeAbility >= 8
  ) {
    if (level === "AAA") {
      result.recommendation = "mlb-consideration";
      result.recommendedLevel = "MLB";
    } else {
      result.recommendation = "promote";
      result.recommendedLevel =
        GM_MINOR_LEAGUE_LEVELS[levelIndex - 1];
    }

    result.reasons.push(
      "Strong performance at the current level.",
      "Current ability supports tougher competition."
    );

    return result;
  }

  if (
    result.performanceScore <= 35 &&
    result.relativeAbility <= -8 &&
    level !== "Single-A"
  ) {
    result.recommendation = "demote";

    result.recommendedLevel =
      GM_MINOR_LEAGUE_LEVELS[levelIndex + 1];

    result.reasons.push(
      "Below-average performance at the current level.",
      "Current ability suggests a lower competition level."
    );

    return result;
  }

  result.reasons.push(
    "Current competition level remains appropriate."
  );

  return result;
}

export function getMinorLeagueMovementRecommendations(
  universe: GMUniverse,
  organizationId?: number
): GMMinorLeagueMovementRecommendation[] {
  return (
    universe.minorLeagueSimulation?.assignments ?? []
  )
    .filter(
      assignment =>
        organizationId === undefined ||
        assignment.organizationId === organizationId
    )
    .map(
      assignment =>
        evaluateMinorLeagueMovement(
          universe,
          assignment.playerId
        )
    )
    .filter(
      (
        result
      ): result is GMMinorLeagueMovementRecommendation =>
        result !== null
    )
    .sort(
      (a, b) =>
        Number(b.recommendation !== "retain") -
        Number(a.recommendation !== "retain") ||
        (b.performanceScore ?? -1) -
        (a.performanceScore ?? -1) ||
        a.playerId - b.playerId
    );
}
