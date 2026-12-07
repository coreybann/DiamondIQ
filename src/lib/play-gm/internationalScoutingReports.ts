import type { GMUniverse } from "./universeTypes";

import type {
  GMInternationalProspect,
  GMInternationalScoutingReport,
} from "./internationalFreeAgencyTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

export const INTERNATIONAL_SCOUTING_LEVELS = [
  { level: 1, confidence: 25, maximumError: 20 },
  { level: 2, confidence: 45, maximumError: 15 },
  { level: 3, confidence: 65, maximumError: 10 },
  { level: 4, confidence: 80, maximumError: 7.5 },
  { level: 5, confidence: 90, maximumError: 5 },
] as const;

function scoutingGrade(value: number): number {
  return Math.max(
    20,
    Math.min(80, Math.round(value / 5) * 5)
  );
}

export function generateInternationalScoutingReport(
  prospect: GMInternationalProspect,
  teamId: number,
  scoutingDate: string,
  scoutingLevel: number,
  franchiseSeed: string
): GMInternationalScoutingReport {
  const configuration =
    INTERNATIONAL_SCOUTING_LEVELS.find(
      entry => entry.level === scoutingLevel
    );

  if (!configuration) {
    throw new Error("Invalid international scouting level.");
  }

  if (
    !Number.isSafeInteger(teamId) ||
    teamId <= 0 ||
    !franchiseSeed.trim()
  ) {
    throw new Error("Invalid international scouting inputs.");
  }

  const date = new Date(
    scoutingDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== scoutingDate
  ) {
    throw new Error("Invalid scouting date.");
  }

  if (
    !Number.isFinite(prospect.overallPotential) ||
    !Number.isFinite(prospect.currentAbility) ||
    prospect.overallPotential < 20 ||
    prospect.overallPotential > 80 ||
    prospect.currentAbility < 20 ||
    prospect.currentAbility > prospect.overallPotential
  ) {
    throw new Error("Invalid underlying prospect attributes.");
  }

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      "international-scouting",
      prospect.signingYear,
      prospect.id,
      teamId,
    ])
  );

  const potentialError =
    (random() * 2 - 1) *
    configuration.maximumError;

  const abilityError =
    (random() * 2 - 1) *
    configuration.maximumError * 0.6;

  const estimatedPotential = scoutingGrade(
    prospect.overallPotential + potentialError
  );

  const estimatedCurrentAbility = Math.min(
    estimatedPotential,
    scoutingGrade(
      prospect.currentAbility + abilityError
    )
  );

  return {
    prospectId: prospect.id,
    teamId,
    scoutingDate,
    estimatedPotential,
    estimatedCurrentAbility,
    confidence: configuration.confidence,
    scoutingLevel,
  };
}

export function getInternationalScoutingReport(
  universe: GMUniverse,
  teamId: number,
  prospectId: number
): GMInternationalScoutingReport | null {
  const matches =
    universe.internationalFreeAgency?.scoutingReports.filter(
      report =>
        report.teamId === teamId &&
        report.prospectId === prospectId
    ) ?? [];

  if (matches.length > 1) {
    throw new Error("Duplicate international scouting reports.");
  }

  return matches[0] ?? null;
}

export function scoutInternationalProspect(
  universe: GMUniverse,
  teamId: number,
  prospectId: number,
  franchiseSeed: string
): GMUniverse {
  const state = universe.internationalFreeAgency;

  if (!state || state.status === "completed") {
    throw new Error("International scouting period unavailable.");
  }

  if (
    universe.currentDate < state.initializedDate ||
    universe.currentDate > state.signingPeriodEnd
  ) {
    throw new Error("International scouting date is outside the period.");
  }

  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Unknown scouting organization.");
  }

  const matches = state.prospects.filter(
    prospect => prospect.id === prospectId
  );

  if (matches.length !== 1) {
    throw new Error("International prospect missing or duplicated.");
  }

  const prospect = matches[0];

  if (
    prospect.status !== "available" ||
    prospect.signingOrganizationId !== null
  ) {
    throw new Error("International prospect is unavailable.");
  }

  const previous = getInternationalScoutingReport(
    universe,
    teamId,
    prospectId
  );

  if (previous) {
    if (
      !Number.isSafeInteger(previous.scoutingLevel) ||
      previous.scoutingLevel < 1 ||
      previous.scoutingLevel > 5
    ) {
      throw new Error("Invalid existing scouting level.");
    }

    if (previous.scoutingDate > universe.currentDate) {
      throw new Error("Cannot scout before the previous scouting date.");
    }

    if (previous.scoutingLevel === 5) {
      return universe;
    }

    if (previous.scoutingDate === universe.currentDate) {
      throw new Error(
        "Prospect has already been scouted today."
      );
    }
  }

  const nextLevel =
    (previous?.scoutingLevel ?? 0) + 1;

  const report = generateInternationalScoutingReport(
    prospect,
    teamId,
    universe.currentDate,
    nextLevel,
    franchiseSeed
  );

  const updated = structuredClone(universe);

  updated.internationalFreeAgency!.scoutingReports =
    updated.internationalFreeAgency!.scoutingReports.filter(
      entry =>
        entry.teamId !== teamId ||
        entry.prospectId !== prospectId
    );

  updated.internationalFreeAgency!.scoutingReports.push(
    report
  );

  return updated;
}
