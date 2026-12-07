import type {
  GMDevelopmentRole,
} from "./playerDevelopmentTypes";

export type GMAgingCurvePoint = {
  age: number;
  annualTalentChange: number;
};

const HITTER_CURVE: readonly GMAgingCurvePoint[] = [
  { age: 16, annualTalentChange: 4.5 },
  { age: 19, annualTalentChange: 4.0 },
  { age: 21, annualTalentChange: 3.0 },
  { age: 23, annualTalentChange: 2.0 },
  { age: 25, annualTalentChange: 1.0 },
  { age: 27, annualTalentChange: 0.25 },
  { age: 29, annualTalentChange: 0 },
  { age: 31, annualTalentChange: -0.75 },
  { age: 33, annualTalentChange: -1.5 },
  { age: 35, annualTalentChange: -2.5 },
  { age: 37, annualTalentChange: -3.5 },
  { age: 40, annualTalentChange: -5.0 },
  { age: 45, annualTalentChange: -6.0 },
];

const PITCHER_CURVE: readonly GMAgingCurvePoint[] = [
  { age: 16, annualTalentChange: 4.0 },
  { age: 19, annualTalentChange: 3.5 },
  { age: 21, annualTalentChange: 2.75 },
  { age: 23, annualTalentChange: 2.0 },
  { age: 25, annualTalentChange: 1.25 },
  { age: 27, annualTalentChange: 0.5 },
  { age: 29, annualTalentChange: 0 },
  { age: 31, annualTalentChange: -0.5 },
  { age: 33, annualTalentChange: -1.25 },
  { age: 35, annualTalentChange: -2.25 },
  { age: 37, annualTalentChange: -3.25 },
  { age: 40, annualTalentChange: -4.5 },
  { age: 45, annualTalentChange: -6.0 },
];

export function getAnnualAgingChange(
  age: number | null,
  role: GMDevelopmentRole
): number {
  if (role !== "hitter" && role !== "pitcher") {
    throw new Error("Invalid development role.");
  }

  if (age === null) return 0;

  if (!Number.isFinite(age) || age <= 0) {
    throw new Error("Invalid aging curve age.");
  }

  const curve =
    role === "pitcher"
      ? PITCHER_CURVE
      : HITTER_CURVE;

  if (age <= curve[0].age) {
    return curve[0].annualTalentChange;
  }

  const last = curve[curve.length - 1];

  if (age >= last.age) {
    return last.annualTalentChange;
  }

  for (let i = 1; i < curve.length; i++) {
    const upper = curve[i];
    const lower = curve[i - 1];

    if (age <= upper.age) {
      const fraction =
        (age - lower.age) /
        (upper.age - lower.age);

      return (
        lower.annualTalentChange +
        fraction *
        (
          upper.annualTalentChange -
          lower.annualTalentChange
        )
      );
    }
  }

  throw new Error("Unable to evaluate aging curve.");
}

export function calculateExpectedAgingChange(
  age: number | null,
  role: GMDevelopmentRole,
  elapsedDays: number
): number {
  if (
    !Number.isSafeInteger(elapsedDays) ||
    elapsedDays < 0
  ) {
    throw new Error("Invalid development duration.");
  }

  const annual = getAnnualAgingChange(
    age,
    role
  );

  return annual * elapsedDays / 365.25;
}

export function getPlayerAgingCurve(
  role: GMDevelopmentRole
): GMAgingCurvePoint[] {
  if (role !== "hitter" && role !== "pitcher") {
    throw new Error("Invalid development role.");
  }

  const curve =
    role === "pitcher"
      ? PITCHER_CURVE
      : HITTER_CURVE;

  return curve.map(point => ({ ...point }));
}
