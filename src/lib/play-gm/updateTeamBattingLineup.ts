import {
  assertManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMBattingLineup,
} from "./teamLineupTypes";

import {
  initializeTeamLineupConfigurations,
} from "./initializeTeamLineupConfigurations";

import {
  validateBattingLineup,
} from "./validateBattingLineup";

import {
  getFranchise,
} from "./franchiseStorage";

import {
  updateFranchiseUniverse,
} from "./updateFranchiseUniverse";

export function updateTeamBattingLineup(
  universe: GMUniverse,
  humanTeamId: number,
  teamId: number,
  lineup: GMBattingLineup
): GMUniverse {
  if (humanTeamId !== teamId) {
    throw new Error(
      "Cannot edit another organization's lineup."
    );
  }

  assertManagementActionAuthorized(
    universe,
    humanTeamId,
    teamId,
    "lineupManagement",
    "human"
  );

  validateBattingLineup(universe, teamId, lineup);

  const initialized =
    initializeTeamLineupConfigurations(universe);

  const normalized: GMBattingLineup = {
    opponentHand: lineup.opponentHand,
    slots: structuredClone(lineup.slots).sort(
      (a, b) => a.battingOrder - b.battingOrder
    ),
  };

  return {
    ...initialized,
    teamLineupConfigurations:
      initialized.teamLineupConfigurations!.map(entry => {
        if (entry.teamId !== teamId) {
          return entry;
        }

        return {
          ...entry,
          updatedDate: universe.currentDate,
          lineupManagement: "manual",
          battingLineups: [
            ...entry.battingLineups.filter(
              previous =>
                previous.opponentHand !==
                normalized.opponentHand
            ),
            normalized,
          ].sort((a, b) =>
            a.opponentHand.localeCompare(b.opponentHand)
          ),
        };
      }),
  };
}

export async function saveFranchiseBattingLineup(
  franchiseId: string,
  teamId: number,
  lineup: GMBattingLineup,
  expectedRevision: number
) {
  const franchise = await getFranchise(franchiseId);

  if (!franchise?.universe) {
    throw new Error("Franchise universe not found.");
  }

  if (franchise.teamId !== teamId) {
    throw new Error(
      "Cannot edit another organization's lineup."
    );
  }

  return updateFranchiseUniverse(
    franchiseId,
    universe =>
      updateTeamBattingLineup(
        universe,
        franchise.teamId,
        teamId,
        lineup
      ),
    expectedRevision
  );
}
