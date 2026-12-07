export function generatePlayerNegotiationTiming(
  playerId: number,
  age: number | null,
  marketAnnualSalaryMillions: number
) {
  if (
    !Number.isSafeInteger(playerId) ||
    playerId <= 0
  ) {
    throw new Error("Invalid player ID.");
  }

  if (
    age !== null &&
    (!Number.isFinite(age) || age <= 0)
  ) {
    throw new Error("Invalid player age.");
  }

  if (
    !Number.isFinite(marketAnnualSalaryMillions) ||
    marketAnnualSalaryMillions <= 0
  ) {
    throw new Error("Invalid market salary.");
  }

  const effectiveAge = age ?? 29;

  const variation =
    ((Math.imul(playerId ^ 97, 2654435761) >>> 0)
      % 1000) / 999;

  const marketTier =
    marketAnnualSalaryMillions >= 25
      ? "elite"
      : marketAnnualSalaryMillions >= 15
        ? "premium"
        : marketAnnualSalaryMillions >= 5
          ? "established"
          : "depth";

  const baseWaitDays =
    marketTier === "elite"
      ? 14
      : marketTier === "premium"
        ? 10
        : marketTier === "established"
          ? 7
          : 3;

  const ageAdjustment =
    effectiveAge >= 35
      ? -2
      : effectiveAge <= 27
        ? 2
        : 0;

  const minimumWaitDays = Math.max(
    2,
    Math.round(
      baseWaitDays +
      ageAdjustment +
      variation * 4
    )
  );

  const preferredDecisionDays =
    minimumWaitDays +
    Math.round(7 + variation * 14);

  const extendedDecisionDays =
    preferredDecisionDays +
    Math.round(14 + variation * 21);

  return {
    playerId,
    age,
    marketTier,
    minimumWaitDays,
    preferredDecisionDays,
    extendedDecisionDays,
  };
}
