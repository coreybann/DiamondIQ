export type GMInternationalProspectAttributes = {
  overallPotential: number;
  currentAbility: number;
};

export const INTERNATIONAL_POTENTIAL_DISTRIBUTION = [
  { grade: 20, weight: 3 },
  { grade: 25, weight: 7 },
  { grade: 30, weight: 15 },
  { grade: 35, weight: 22 },
  { grade: 40, weight: 23 },
  { grade: 45, weight: 15 },
  { grade: 50, weight: 8 },
  { grade: 55, weight: 4 },
  { grade: 60, weight: 1.8 },
  { grade: 65, weight: 0.8 },
  { grade: 70, weight: 0.3 },
  { grade: 75, weight: 0.08 },
  { grade: 80, weight: 0.02 },
] as const;

export function generateInternationalPotential(
  random: () => number
): number {
  const draw = random() * 100;

  let cumulative = 0;

  for (
    const entry of INTERNATIONAL_POTENTIAL_DISTRIBUTION
  ) {
    cumulative += entry.weight;

    if (draw < cumulative) {
      return entry.grade;
    }
  }

  return 80;
}

export function generateInternationalProspectAttributes(
  age: number,
  random: () => number
): GMInternationalProspectAttributes {
  if (
    !Number.isSafeInteger(age) ||
    age < 16 ||
    age > 60
  ) {
    throw new Error("Invalid international prospect age.");
  }

  const overallPotential =
    generateInternationalPotential(random);

  const ageAdjustment =
    Math.min(15, (age - 16) * 2.5);

  const talentAdjustment =
    Math.max(0, overallPotential - 40) * 0.15;

  const variation = random() * 10;

  const rawAbility =
    17.5 +
    ageAdjustment +
    talentAdjustment +
    variation;

  const currentAbility = Math.max(
    20,
    Math.min(
      overallPotential,
      50,
      Math.round(rawAbility / 5) * 5
    )
  );

  return {
    overallPotential,
    currentAbility,
  };
}
