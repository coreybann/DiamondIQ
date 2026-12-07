import type { GMPlayer } from "./universeTypes";
import type { PlayerWarProjection } from "./loadPlayerWarProjections";
import { evaluateFreeAgentValue } from "./evaluateFreeAgentValue";

export type GMTradePlayerValue = {
  playerId: number;
  projectedWar: number | null;
  annualMarketValueMillions: number | null;
  annualSalaryMillions: number | null;
  annualSurplusMillions: number | null;
  prospectValue: number;
  ageMultiplier: number;
  tradeValue: number | null;
  confidence: "high" | "medium" | "low" | "unavailable";
};

export function evaluateTradePlayerValue(
  player: GMPlayer,
  projections: ReadonlyMap<number, PlayerWarProjection>,
  historicalWarByPlayer: ReadonlyMap<number, number>
): GMTradePlayerValue {
  const age = player.age;

  const validAge =
    age !== null &&
    Number.isFinite(age) &&
    age > 0;

  const ageMultiplier = !validAge
    ? 1
    : age <= 23
      ? 1.35
      : age <= 27
        ? 1.2
        : age <= 30
          ? 1
          : age <= 33
            ? 0.85
            : 0.65;

  const projection = projections.get(player.id);
  const historicalWar = historicalWarByPlayer.get(player.id);

  const hasProjection =
    projection !== undefined &&
    Number.isFinite(projection.projectedWar);

  const hasHistoricalWar =
    historicalWar !== undefined &&
    Number.isFinite(historicalWar);

  const salaryKnown =
    player.salaryMillions !== null &&
    Number.isFinite(player.salaryMillions) &&
    player.salaryMillions >= 0 &&
    (
      player.salaryType === "listed" ||
      player.salaryType === "simulated"
    );

  const annualSalaryMillions = salaryKnown
    ? player.salaryMillions
    : null;

  let projectedWar: number | null = null;
  let annualMarketValueMillions: number | null = null;

  if (
    validAge &&
    player.position.trim() &&
    (hasProjection || hasHistoricalWar)
  ) {
    const valuation = evaluateFreeAgentValue(
      {
        playerId: player.id,
        age,
        position: player.position,
        war2025_2026: hasHistoricalWar
          ? historicalWar
          : projection!.projectedWar * 2,
      },
      hasProjection ? projections : new Map()
    );

    projectedWar = valuation.projectedWar;
    annualMarketValueMillions =
      valuation.estimatedAnnualValueMillions;
  }

  const annualSurplusMillions =
    annualMarketValueMillions !== null &&
    annualSalaryMillions !== null
      ? annualMarketValueMillions - annualSalaryMillions
      : null;

  function validProspectScore(value: number | null) {
    return value !== null &&
      Number.isFinite(value) &&
      value >= 0;
  }

  const prospectScores = [
    player.prospectProjectionScore,
    player.prospectDevelopmentScore,
  ].filter(
    (score): score is number => validProspectScore(score)
  );

  const prospectValue =
    player.rosterStatus === "minor-league" &&
    prospectScores.length > 0
      ? Math.min(
          100,
          prospectScores.reduce((a, b) => a + b, 0) /
            prospectScores.length
        ) * 0.4
      : 0;

  const hasProspectData =
    player.rosterStatus === "minor-league" &&
    prospectScores.length > 0;

  const performanceValue =
    annualMarketValueMillions === null
      ? 0
      : Math.max(0, annualMarketValueMillions) * 0.5;

  const surplusValue =
    annualSurplusMillions === null
      ? 0
      : annualSurplusMillions;

  const tradeValue =
    projectedWar === null && !hasProspectData
      ? null
      : Math.round(
          (
            (performanceValue + surplusValue) *
              ageMultiplier +
            prospectValue
          ) * 10
        ) / 10;

  const confidence =
    tradeValue === null
      ? "unavailable"
      : hasProjection && salaryKnown && validAge
        ? "high"
        : projectedWar !== null && salaryKnown
          ? "medium"
          : "low";

  return {
    playerId: player.id,
    projectedWar,
    annualMarketValueMillions,
    annualSalaryMillions,
    annualSurplusMillions,
    prospectValue,
    ageMultiplier,
    tradeValue,
    confidence,
  };
}
