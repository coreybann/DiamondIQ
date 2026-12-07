import type { GMPlayer } from "./universeTypes";

import type {
  GMMinorLeagueLevel,
} from "./minorLeagueSimulationTypes";

export type GMMinorLeagueHittingProjection = {
  battingAverage: number;
  walkRate: number;
  strikeoutRate: number;
  homeRunRate: number;
  doubleRate: number;
  tripleRate: number;
  stolenBaseRate: number;
};

export type GMMinorLeaguePitchingProjection = {
  strikeoutsPerNine: number;
  walksPerNine: number;
  hitsPerNine: number;
  homeRunsPerNine: number;
  earnedRunAverage: number;
};

export type GMMinorLeaguePerformanceProjection = {
  playerId: number;
  level: GMMinorLeagueLevel;
  currentAbility: number;
  competitionDifficulty: number;
  relativeAbility: number;
  source: "simulated";
  hitting: GMMinorLeagueHittingProjection | null;
  pitching: GMMinorLeaguePitchingProjection | null;
};

const DIFFICULTY: Record<GMMinorLeagueLevel, number> = {
  "Single-A": 35,
  "High-A": 45,
  AA: 55,
  AAA: 65,
};

function clamp(
  value: number,
  min: number,
  max: number
): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function validScore(
  value: number | null
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

export function getMinorLeagueCurrentAbility(
  player: GMPlayer
): number {
  const development = player.prospectDevelopmentScore;
  const projection = player.prospectProjectionScore;

  if (validScore(development)) {
    return development;
  }

  const age =
    player.age !== null &&
    Number.isFinite(player.age)
      ? clamp(player.age, 16, 45)
      : 22;

  const maturity =
    clamp((age - 18) * 2.5, 0, 20);

  const baseline = 32 + maturity;

  if (validScore(projection)) {
    return round(
      clamp(
        baseline * 0.65 +
        projection * 0.35,
        15,
        90
      )
    );
  }

  return round(
    clamp(
      baseline + (player.onFortyMan ? 8 : 0),
      15,
      90
    )
  );
}

export function projectMinorLeaguePerformance(
  player: GMPlayer,
  level: GMMinorLeagueLevel
): GMMinorLeaguePerformanceProjection {
  const difficulty = DIFFICULTY[level];

  if (!Number.isFinite(difficulty)) {
    throw new Error("Invalid minor league level.");
  }

  const currentAbility =
    getMinorLeagueCurrentAbility(player);

  const relativeAbility =
    clamp(currentAbility - difficulty, -50, 50);

  const adjustment = relativeAbility / 50;

  const position = player.position
    .trim()
    .toUpperCase();

  const pitcher = [
    "P", "SP", "RP", "CP", "LHP", "RHP",
  ].includes(position);

  const twoWay = [
    "TWP", "TWO-WAY",
  ].includes(position);

  const hitting =
    !pitcher || twoWay
      ? {
          battingAverage: round(
            clamp(0.250 + adjustment * 0.085, 0.150, 0.380)
          ),
          walkRate: round(
            clamp(0.085 + adjustment * 0.035, 0.030, 0.160)
          ),
          strikeoutRate: round(
            clamp(0.240 - adjustment * 0.100, 0.080, 0.420)
          ),
          homeRunRate: round(
            clamp(0.025 + adjustment * 0.018, 0.003, 0.070)
          ),
          doubleRate: round(
            clamp(0.045 + adjustment * 0.015, 0.020, 0.080)
          ),
          tripleRate: round(
            clamp(0.005 + adjustment * 0.002, 0.001, 0.015)
          ),
          stolenBaseRate: round(
            clamp(0.025 + adjustment * 0.010, 0.005, 0.060)
          ),
        }
      : null;

  const pitching =
    pitcher || twoWay
      ? {
          strikeoutsPerNine: round(
            clamp(8.5 + adjustment * 3.5, 4, 15)
          ),
          walksPerNine: round(
            clamp(3.6 - adjustment * 1.7, 1, 7)
          ),
          hitsPerNine: round(
            clamp(8.8 - adjustment * 3, 4.5, 14)
          ),
          homeRunsPerNine: round(
            clamp(0.9 - adjustment * 0.5, 0.15, 2.5)
          ),
          earnedRunAverage: round(
            clamp(4.35 - adjustment * 2.4, 1.2, 9)
          ),
        }
      : null;

  return {
    playerId: player.id,
    level,
    currentAbility,
    competitionDifficulty: difficulty,
    relativeAbility,
    source: "simulated",
    hitting,
    pitching,
  };
}
