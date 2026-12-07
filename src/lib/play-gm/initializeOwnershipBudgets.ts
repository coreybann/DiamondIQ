import type { GMUniverse } from "./universeTypes";

import {
  calculateOwnershipBudget,
  type HistoricalPayroll,
} from "./calculateOwnershipBudget";

export type OwnershipPayrollHistory = Record<
  string,
  HistoricalPayroll[]
>;

export function initializeOwnershipBudgets(
  universe: GMUniverse,
  history: OwnershipPayrollHistory
): GMUniverse {
  return {
    ...universe,
    teams: universe.teams.map((team) => {
      if (team.ownershipBudget) {
        return team;
      }

      const teamHistory = history[team.abbreviation];

      if (!teamHistory) {
        throw new Error(
          `Missing ownership payroll history for ${team.name}.`
        );
      }

      const latestSeason = Math.max(
        ...teamHistory.map((entry) => entry.season)
      );

      if (latestSeason !== universe.season - 1) {
        throw new Error(
          `Invalid ownership payroll history season for ${team.name}.`
        );
      }

      const budget = calculateOwnershipBudget(teamHistory);

      return {
        ...team,
        ownershipBudget: {
          season: universe.season,
          modelVersion: 1,
          source: "historical" as const,
          ...budget,
        },
      };
    }),
  };
}
