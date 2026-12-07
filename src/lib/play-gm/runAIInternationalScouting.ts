import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

import {
  getInternationalScoutingResources,
  getRemainingInternationalScoutingPoints,
  discoverInternationalProspects,
  spendInternationalScoutingPoints,
  INTERNATIONAL_SCOUTING_RULES,
} from "./internationalScoutingResources";

export const AI_INTERNATIONAL_SCOUTING_RULES = {
  scoutingDays: [1, 8, 15, 22],
  maximumEvaluationsPerRound: 8,
  minimumAdvancedScoutingPotential: 45,
  discoveryReservePoints: 30,
} as const;

export type GMAIInternationalScoutingResult = {
  universe: GMUniverse;
  organizationsScouted: number;
  prospectsDiscovered: number;
  evaluationsCompleted: number;
  pointsSpent: number;
};

export function runAIInternationalScouting(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string
): GMAIInternationalScoutingResult {
  const result: GMAIInternationalScoutingResult = {
    universe,
    organizationsScouted: 0,
    prospectsDiscovered: 0,
    evaluationsCompleted: 0,
    pointsSpent: 0,
  };

  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Unknown human organization.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("International scouting seed required.");
  }

  const state = universe.internationalFreeAgency;

  if (
    !state ||
    state.status === "completed" ||
    universe.currentDate < state.initializedDate ||
    universe.currentDate > state.signingPeriodEnd
  ) {
    return result;
  }

  const day = Number(
    universe.currentDate.slice(8, 10)
  );

  if (
    !AI_INTERNATIONAL_SCOUTING_RULES.scoutingDays
      .some(value => value === day)
  ) {
    return result;
  }

  let updated = universe;

  const teams = universe.teams
    .filter(team => isManagementActionAuthorized(universe, humanTeamId, team.id, "internationalScouting", "ai"))
    .sort((a, b) => a.id - b.id);

  for (const team of teams) {
    const currentState =
      updated.internationalFreeAgency!;

    const initialResources =
      getInternationalScoutingResources(
        updated,
        team.id
      );

    const initialPoints =
      initialResources.usedPoints;

    const alreadyScoutedToday =
      currentState.scoutingReports.some(
        report =>
          report.teamId === team.id &&
          report.scoutingDate === updated.currentDate
      );

    if (alreadyScoutedToday) {
      continue;
    }

    if (
      getRemainingInternationalScoutingPoints(
        updated,
        team.id
      ) <= 0
    ) {
      continue;
    }

    const random = createSimulationRandom(
      JSON.stringify([
        franchiseSeed,
        currentState.signingYear,
        team.id,
        updated.currentDate,
        "ai-international-scouting",
      ])
    );

    const knownIds = new Set(
      initialResources.discoveredProspectIds
    );

    const reports = new Map(
      currentState.scoutingReports
        .filter(report => report.teamId === team.id)
        .map(report => [report.prospectId, report])
    );

    const unscoutedCount =
      currentState.prospects.filter(
        prospect =>
          prospect.status === "available" &&
          knownIds.has(prospect.id) &&
          !reports.has(prospect.id)
      ).length;

    if (
      unscoutedCount < 20 &&
      getRemainingInternationalScoutingPoints(
        updated,
        team.id
      ) >=
        AI_INTERNATIONAL_SCOUTING_RULES
          .discoveryReservePoints
    ) {
      const before =
        initialResources.discoveredProspectIds.length;

      updated = discoverInternationalProspects(
        updated,
        team.id,
        franchiseSeed
      );

      const after =
        getInternationalScoutingResources(
          updated,
          team.id
        ).discoveredProspectIds.length;

      result.prospectsDiscovered += after - before;
    }

    const discoveredIds = new Set(
      getInternationalScoutingResources(
        updated,
        team.id
      ).discoveredProspectIds
    );

    const candidates =
      updated.internationalFreeAgency!.prospects
        .filter(
          prospect =>
            prospect.status === "available" &&
            prospect.signingOrganizationId === null &&
            discoveredIds.has(prospect.id)
        )
        .sort((a, b) => a.id - b.id)
        .map(prospect => {
          const report = reports.get(prospect.id);
          const level = report?.scoutingLevel ?? 0;

          return {
            prospectId: prospect.id,
            level,
            priority: report
              ? report.estimatedPotential -
                level * 4 + random() * 8
              : 40 + random() * 15,
            eligible:
              level < 5 &&
              (
                !report ||
                report.estimatedPotential >=
                  AI_INTERNATIONAL_SCOUTING_RULES
                    .minimumAdvancedScoutingPotential
              ),
          };
        })
        .filter(candidate => candidate.eligible)
        .sort(
          (a, b) =>
            b.priority - a.priority ||
            a.prospectId - b.prospectId
        );

    let evaluations = 0;

    for (const candidate of candidates) {
      if (
        evaluations >=
        AI_INTERNATIONAL_SCOUTING_RULES
          .maximumEvaluationsPerRound
      ) {
        break;
      }

      const cost =
        INTERNATIONAL_SCOUTING_RULES
          .scoutingCosts[candidate.level];

      if (
        getRemainingInternationalScoutingPoints(
          updated,
          team.id
        ) < cost
      ) {
        continue;
      }

      updated = spendInternationalScoutingPoints(
        updated,
        team.id,
        candidate.prospectId,
        franchiseSeed
      );

      evaluations++;
    }

    const spent =
      getInternationalScoutingResources(
        updated,
        team.id
      ).usedPoints - initialPoints;

    if (spent > 0) {
      result.organizationsScouted++;
      result.pointsSpent += spent;
      result.evaluationsCompleted += evaluations;
    }
  }

  result.universe = updated;

  return result;
}
