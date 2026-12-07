import type { GMUniverse } from "./universeTypes";

import {
  getAutomaticManagementTeamIds,
} from "./managementResponsibilityAuthorization";

import {
  getScoutingResources,
  assignAmateurScouting,
} from "./manageAmateurScouting";

import {
  createSimulationRandom,
} from "./simulationRandom";

export function runAIAmateurScouting(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string
) {
  const automaticTeamIds = getAutomaticManagementTeamIds(
    universe,
    humanTeamId,
    "amateurScouting"
  );

  if (!franchiseSeed.trim()) {
    throw new Error("Missing amateur scouting seed.");
  }

  let current = universe;
  let organizationsScouted = 0;
  let observationsAdded = 0;

  const finish = () => ({
    universe: current,
    organizationsScouted,
    observationsAdded,
  });

  const draft = universe.amateurDraft;

  if (
    !draft ||
    draft.season !== universe.season ||
    draft.status !== "scouting" ||
    draft.draftStartDate === null ||
    universe.currentDate >= draft.draftStartDate
  ) {
    return finish();
  }

  const day = Number(universe.currentDate.slice(8, 10));

  if (![1, 8, 15, 22].includes(day)) {
    return finish();
  }

  for (const teamId of automaticTeamIds) {
    const resources = getScoutingResources(
      current,
      teamId
    );

    const remaining = Math.min(
      10,
      resources.dailyCapacity -
        resources.observationsUsed
    );

    if (remaining <= 0) continue;

    const reports = new Map(
      current.amateurDraft!.scoutingReports
        .filter(report => report.teamId === teamId)
        .map(report => [report.prospectId, report])
    );

    if (
      [...reports.values()].some(
        report =>
          report.evaluatedDate === current.currentDate
      )
    ) {
      continue;
    }

    const random = createSimulationRandom(
      JSON.stringify([
        franchiseSeed,
        "amateur-scouting",
        current.season,
        current.currentDate,
        teamId,
      ])
    );

    const candidates = [...draft.prospects]
      .sort((a, b) => a.id.localeCompare(b.id))
      .filter(prospect => {
        const report = reports.get(prospect.id);

        return !report ||
          (report.observationCount ?? 1) < 100;
      })
      .map(prospect => ({
        prospectId: prospect.id,
        score:
          random() * 100 -
          (reports.get(prospect.id)?.observationCount ?? 0)
            * 10,
      }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.prospectId.localeCompare(b.prospectId)
      )
      .slice(0, remaining);

    let teamObservations = 0;

    for (const candidate of candidates) {
      const result = assignAmateurScouting(
        current,
        candidate.prospectId,
        teamId,
        franchiseSeed
      );

      current = result.universe;

      if (result.observationAdded) {
        observationsAdded++;
        teamObservations++;
      }
    }

    if (teamObservations > 0) {
      organizationsScouted++;
    }
  }

  return finish();
}
