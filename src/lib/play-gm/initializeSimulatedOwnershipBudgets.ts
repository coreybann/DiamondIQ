import type { GMUniverse } from "./universeTypes";

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function initializeSimulatedOwnershipBudgets(
  universe: GMUniverse
): GMUniverse {
  return {
    ...universe,
    teams: universe.teams.map((team) => {
      if (
        team.ownershipBudget ||
        !Number.isFinite(team.payrollMillions) ||
        team.payrollMillions <= 0
      ) {
        return team;
      }

      const payroll = team.payrollMillions;

      return {
        ...team,
        ownershipBudget: {
          season: universe.season,
          modelVersion: 1,
          source: "simulated" as const,
          historicalBaselineMillions: 0,
          targetPayrollMillions: round(payroll * 1.10),
          flexiblePayrollMillions: round(payroll * 1.20),
          exceptionalPayrollMillions: round(payroll * 1.30),
        },
      };
    }),
  };
}
