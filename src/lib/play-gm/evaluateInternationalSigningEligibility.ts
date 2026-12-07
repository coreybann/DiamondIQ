import type { GMUniverse } from "./universeTypes";

import type {
  GMInternationalProspect,
} from "./internationalFreeAgencyTypes";

export type GMInternationalEligibilityResult = {
  eligible: boolean;
  reason: string;
  ageAtSigning: number | null;
};

function validDate(value: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) {
    return false;
  }

  const date = new Date(value + "T00:00:00Z");

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function calculateInternationalSigningAge(
  birthDate: string,
  signingDate: string
): number | null {
  if (
    !validDate(birthDate) ||
    !validDate(signingDate) ||
    birthDate > signingDate
  ) {
    return null;
  }

  let age =
    Number(signingDate.slice(0, 4)) -
    Number(birthDate.slice(0, 4));

  if (
    signingDate.slice(5) < birthDate.slice(5)
  ) {
    age--;
  }

  return age;
}

export function evaluateInternationalProspectEligibility(
  prospect: GMInternationalProspect,
  signingYear: number,
  signingDate: string
): GMInternationalEligibilityResult {
  const age = calculateInternationalSigningAge(
    prospect.birthDate,
    signingDate
  );

  const result = (
    eligible: boolean,
    reason: string
  ): GMInternationalEligibilityResult => ({
    eligible,
    reason,
    ageAtSigning: age,
  });

  if (
    !Number.isSafeInteger(prospect.id) ||
    prospect.id <= 0 ||
    !prospect.name.trim() ||
    !prospect.country.trim()
  ) {
    return result(false, "Invalid prospect identity.");
  }

  if (
    !Number.isSafeInteger(signingYear) ||
    signingYear < 1901 ||
    signingYear > 9999 ||
    prospect.signingYear !== signingYear ||
    Number(signingDate.slice(0, 4)) !== signingYear
  ) {
    return result(false, "Incorrect signing year.");
  }

  if (age === null) {
    return result(false, "Invalid prospect birth or signing date.");
  }

  if (age < 16) {
    return result(false, "Prospect must be at least 16 years old.");
  }

  const ageAtSeptemberFirst =
    calculateInternationalSigningAge(
      prospect.birthDate,
      String(signingYear) + "-09-01"
    );

  if (
    ageAtSeptemberFirst === null ||
    ageAtSeptemberFirst < 17
  ) {
    return result(
      false,
      "Prospect must turn 17 by September 1 of the signing year."
    );
  }

  if (
    prospect.status !== "available" ||
    prospect.signingOrganizationId !== null
  ) {
    return result(false, "Prospect is no longer available.");
  }

  return result(true, "Eligible international amateur prospect.");
}

export function evaluateInternationalSigningEligibility(
  universe: GMUniverse,
  teamId: number,
  prospectId: number
): GMInternationalEligibilityResult {
  const reject = (
    reason: string
  ): GMInternationalEligibilityResult => ({
    eligible: false,
    reason,
    ageAtSigning: null,
  });

  if (
    !universe.teams.some(team => team.id === teamId)
  ) {
    return reject("Unknown organization.");
  }

  const state = universe.internationalFreeAgency;

  if (!state) {
    return reject("International signing period is not initialized.");
  }

  if (
    state.status !== "open" ||
    universe.currentDate < state.signingPeriodStart ||
    universe.currentDate > state.signingPeriodEnd
  ) {
    return reject("International signing period is closed.");
  }

  const prospects = state.prospects.filter(
    prospect => prospect.id === prospectId
  );

  if (prospects.length !== 1) {
    return reject("International prospect is missing or duplicated.");
  }

  if (
    state.signings.some(
      signing => signing.prospectId === prospectId
    )
  ) {
    return reject("Prospect has already signed.");
  }

  if (
    universe.players.some(
      player => player.id === prospectId
    )
  ) {
    return reject("Prospect already exists in the professional player universe.");
  }

  return evaluateInternationalProspectEligibility(
    prospects[0],
    state.signingYear,
    universe.currentDate
  );
}
