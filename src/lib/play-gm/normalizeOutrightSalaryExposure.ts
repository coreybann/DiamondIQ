import type {
  FreeAgentValuation,
} from "./evaluateFreeAgentValue";

export function normalizeOutrightSalaryExposure(
  salaryRiskByPlayer: ReadonlyMap<number, number | null>,
  valuations: readonly FreeAgentValuation[]
) {
  const marketYearsByPlayer = new Map<number, number>();

  for (const valuation of valuations) {
    if (marketYearsByPlayer.has(valuation.playerId)) {
      throw new Error("Duplicate salary exposure valuation.");
    }

    const years = valuation.marketContract.years;

    if (!Number.isSafeInteger(years) || years <= 0) {
      throw new Error("Invalid market contract duration.");
    }

    marketYearsByPlayer.set(
      valuation.playerId,
      years
    );
  }

  const annualizedRiskByPlayer =
    new Map<number, number | null>();

  const evaluations: {
    playerId: number;
    totalSalaryAtRiskMillions: number | null;
    marketContractYears: number | null;
    annualizedSalaryAtRiskMillions: number | null;
  }[] = [];

  for (const [playerId, risk] of salaryRiskByPlayer) {
    if (
      risk !== null &&
      (!Number.isFinite(risk) || risk < 0)
    ) {
      throw new Error("Invalid total salary exposure.");
    }

    const years =
      marketYearsByPlayer.get(playerId) ?? null;

    const annualized =
      risk === 0
        ? 0
        : risk === null || years === null
          ? null
          : Number((risk / years).toFixed(6));

    annualizedRiskByPlayer.set(
      playerId,
      annualized
    );

    evaluations.push({
      playerId,
      totalSalaryAtRiskMillions: risk,
      marketContractYears: years,
      annualizedSalaryAtRiskMillions: annualized,
    });
  }

  return {
    annualizedRiskByPlayer,
    evaluations,
    summary: {
      evaluated: evaluations.length,
      normalized: evaluations.filter(
        entry =>
          entry.annualizedSalaryAtRiskMillions !== null
      ).length,
      requiresReview: evaluations.filter(
        entry =>
          entry.annualizedSalaryAtRiskMillions === null
      ).length,
    },
  };
}
