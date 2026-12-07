import type { GMUniverse } from "./universeTypes";

import {
  getManagementResponsibilityControl,
} from "./managementResponsibilityAuthorization";

export function shouldUseManualManagementConfiguration(
  universe: GMUniverse,
  teamId: number,
  responsibility:
    | "lineupManagement"
    | "pitchingManagement",
  configuredManual: boolean
): boolean {
  const settings =
    universe.managementResponsibilitySettings;

  if (!settings) {
    return configuredManual;
  }

  const control = getManagementResponsibilityControl(
    universe,
    settings.humanTeamId,
    teamId,
    responsibility
  );

  return control === "manual" && configuredManual;
}
