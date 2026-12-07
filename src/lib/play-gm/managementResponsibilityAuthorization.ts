import type { GMUniverse } from "./universeTypes";

import {
  GM_MANAGEMENT_RESPONSIBILITIES,
} from "./managementResponsibilityTypes";

import type {
  GMManagementResponsibility,
  GMManagementControl,
} from "./managementResponsibilityTypes";

import {
  getManagementResponsibilitySettings,
  validateManagementResponsibilitySettings,
} from "./managementResponsibilitySettings";

export type GMManagementActor = "human" | "ai";

function validateResponsibility(
  responsibility: GMManagementResponsibility
): void {
  if (
    !GM_MANAGEMENT_RESPONSIBILITIES.includes(
      responsibility
    )
  ) {
    throw new Error("Unknown management responsibility.");
  }
}

export function getManagementResponsibilityControl(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  responsibility: GMManagementResponsibility
): GMManagementControl {
  validateResponsibility(responsibility);

  const settings = getManagementResponsibilitySettings(
    universe,
    humanTeamId
  );

  if (
    universe.teams.filter(
      team => team.id === teamId
    ).length !== 1
  ) {
    throw new Error("Unknown management organization.");
  }

  if (teamId !== humanTeamId) {
    return "automatic";
  }

  return settings.assignments[responsibility];
}

export function isManagementActionAuthorized(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  responsibility: GMManagementResponsibility,
  actor: GMManagementActor
): boolean {
  if (actor !== "human" && actor !== "ai") {
    throw new Error("Invalid management actor.");
  }

  const control = getManagementResponsibilityControl(
    universe,
    humanTeamId,
    teamId,
    responsibility
  );

  if (actor === "human") {
    return teamId === humanTeamId &&
      control === "manual";
  }

  return control === "automatic";
}

export function assertManagementActionAuthorized(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  responsibility: GMManagementResponsibility,
  actor: GMManagementActor
): void {
  if (
    !isManagementActionAuthorized(
      universe,
      humanTeamId,
      teamId,
      responsibility,
      actor
    )
  ) {
    throw new Error(
      "Management action is not authorized: " +
      responsibility
    );
  }
}

export function getAutomaticManagementTeamIds(
  universe: GMUniverse,
  humanTeamId: number,
  responsibility: GMManagementResponsibility
): number[] {
  validateResponsibility(responsibility);

  const settings = getManagementResponsibilitySettings(
    universe,
    humanTeamId
  );

  return universe.teams
    .filter(team =>
      team.id !== humanTeamId ||
      settings.assignments[responsibility] === "automatic"
    )
    .map(team => team.id)
    .sort((a, b) => a - b);
}

export function setManagementResponsibilityControl(
  universe: GMUniverse,
  humanTeamId: number,
  responsibility: GMManagementResponsibility,
  control: GMManagementControl
): GMUniverse {
  validateResponsibility(responsibility);

  if (control !== "manual" && control !== "automatic") {
    throw new Error("Invalid management control.");
  }

  const settings = getManagementResponsibilitySettings(
    universe,
    humanTeamId
  );

  if (
    universe.managementResponsibilitySettings &&
    settings.assignments[responsibility] === control
  ) {
    return universe;
  }

  settings.assignments[responsibility] = control;
  settings.updatedDate = universe.currentDate;

  validateManagementResponsibilitySettings(
    universe,
    humanTeamId,
    settings
  );

  const updated = structuredClone(universe);

  updated.managementResponsibilitySettings = settings;

  return updated;
}
