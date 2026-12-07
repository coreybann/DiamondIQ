export const INTERNATIONAL_BONUS_BASELINES = [
  { grade: 20, bonusMillions: 0.005 },
  { grade: 25, bonusMillions: 0.01 },
  { grade: 30, bonusMillions: 0.025 },
  { grade: 35, bonusMillions: 0.06 },
  { grade: 40, bonusMillions: 0.12 },
  { grade: 45, bonusMillions: 0.25 },
  { grade: 50, bonusMillions: 0.50 },
  { grade: 55, bonusMillions: 0.90 },
  { grade: 60, bonusMillions: 1.50 },
  { grade: 65, bonusMillions: 2.50 },
  { grade: 70, bonusMillions: 3.50 },
  { grade: 75, bonusMillions: 4.50 },
  { grade: 80, bonusMillions: 5.50 },
] as const;

export function generateInternationalSigningBonusDemand(
  overallPotential: number,
  currentAbility: number,
  age: number,
  random: () => number
): number {
  const baseline = INTERNATIONAL_BONUS_BASELINES.find(
    entry => entry.grade === overallPotential
  );

  if (!baseline) {
    throw new Error("Invalid international potential grade.");
  }

  if (
    !Number.isFinite(currentAbility) ||
    currentAbility < 20 ||
    currentAbility > overallPotential ||
    currentAbility % 5 !== 0
  ) {
    throw new Error("Invalid international current ability.");
  }

  if (
    !Number.isSafeInteger(age) ||
    age < 16 ||
    age > 60
  ) {
    throw new Error("Invalid international signing age.");
  }

  const readinessMultiplier =
    1 + Math.max(0, currentAbility - 25) * 0.0125;

  const ageMultiplier = Math.max(
    0.65,
    1 - (age - 16) * 0.06
  );

  const draw = random();

  if (
    !Number.isFinite(draw) ||
    draw < 0 ||
    draw >= 1
  ) {
    throw new Error("Invalid signing bonus random draw.");
  }

  const marketMultiplier = 0.75 + draw * 0.50;

  const demand =
    baseline.bonusMillions *
    readinessMultiplier *
    ageMultiplier *
    marketMultiplier;

  return Math.max(
    0.001,
    Math.min(
      6,
      Math.round(demand * 1000) / 1000
    )
  );
}

export function getInternationalBonusNegotiationRange(
  expectedBonusMillions: number
): {
  minimumBonusMillions: number;
  targetBonusMillions: number;
  premiumBonusMillions: number;
} {
  if (
    !Number.isFinite(expectedBonusMillions) ||
    expectedBonusMillions <= 0
  ) {
    throw new Error("Invalid expected signing bonus.");
  }

  const round = (value: number) =>
    Math.round(value * 1000) / 1000;

  return {
    minimumBonusMillions: Math.max(
      0.001,
      round(expectedBonusMillions * 0.75)
    ),
    targetBonusMillions: expectedBonusMillions,
    premiumBonusMillions: round(
      expectedBonusMillions * 1.20
    ),
  };
}
