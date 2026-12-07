import type { GMUniverse } from "./universeTypes";

import {
  GM_MANAGEMENT_RESPONSIBILITIES,
  GM_DEFAULT_MANAGEMENT_ASSIGNMENTS,
} from "./managementResponsibilityTypes";

import type {
  GMManagementResponsibilitySettings,
} from "./managementResponsibilityTypes";

function validateHumanOrganization(
  universe: GMUniverse,
  humanTeamId: number
): void {
  if (
    !Number.isSafeInteger(humanTeamId) ||
    humanTeamId <= 0 ||
    universe.teams.filter(
      team => team.id === humanTeamId
    ).length !== 1
  ) {
    throw new Error("Invalid human organization.");
  }
}

function validateDate(date: string): void {
  if (
    typeof date !== "string" ||
    !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)
  ) {
    throw new Error("Invalid management settings date.");
  }

  const parsed = new Date(date + "T00:00:00Z");

  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid management settings date.");
  }
}

export function validateManagementResponsibilitySettings(
  universe: GMUniverse,
  humanTeamId: number,
  settings: GMManagementResponsibilitySettings
): void {
  validateHumanOrganization(universe, humanTeamId);

  if (settings.modelVersion !== 1) {
    throw new Error("Unsupported management settings version.");
  }

  if (settings.humanTeamId !== humanTeamId) {
    throw new Error("Management settings organization mismatch.");
  }

  validateDate(settings.updatedDate);
  validateDate(universe.currentDate);

  if (settings.updatedDate > universe.currentDate) {
    throw new Error("Management settings date is in the future.");
  }

  if (
    !settings.assignments ||
    typeof settings.assignments !== "object" ||
    Array.isArray(settings.assignments)
  ) {
    throw new Error("Invalid management assignments.");
  }

  const keys = Object.keys(settings.assignments);

  if (keys.length !== GM_MANAGEMENT_RESPONSIBILITIES.length) {
    throw new Error("Incomplete or unknown management assignments.");
  }

  for (const responsibility of GM_MANAGEMENT_RESPONSIBILITIES) {
    if (
      !Object.prototype.hasOwnProperty.call(
        settings.assignments,
        responsibility
      )
    ) {
      throw new Error("Missing management responsibility.");
    }

    const control = settings.assignments[responsibility];

    if (control !== "manual" && control !== "automatic") {
      throw new Error("Invalid management control.");
    }
  }
}

export function getManagementResponsibilitySettings(
  universe: GMUniverse,
  humanTeamId: number
): GMManagementResponsibilitySettings {
  validateHumanOrganization(universe, humanTeamId);

  const settings =
    universe.managementResponsibilitySettings === undefined
      ? {
          modelVersion: 1 as const,
          humanTeamId,
          updatedDate: universe.currentDate,
          assignments: {
            ...GM_DEFAULT_MANAGEMENT_ASSIGNMENTS,
          },
        }
      : universe.managementResponsibilitySettings;

  validateManagementResponsibilitySettings(
    universe,
    humanTeamId,
    settings
  );

  return structuredClone(settings);
}

export function initializeManagementResponsibilitySettings(
  universe: GMUniverse,
  humanTeamId: number
): GMUniverse {
  const settings = getManagementResponsibilitySettings(
    universe,
    humanTeamId
  );

  if (universe.managementResponsibilitySettings !== undefined) {
    return universe;
  }

  const updated = structuredClone(universe);

  updated.managementResponsibilitySettings = settings;

  return updated;
}
