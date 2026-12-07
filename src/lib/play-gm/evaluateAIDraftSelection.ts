import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMAmateurScoutingReport,
} from "./amateurDraftTypes";

import {
  evaluateAmateurProspect,
} from "./evaluateAmateurProspect";

import {
  getCurrentDraftPick,
} from "./validateDraftSelection";

import {
  executeDraftSelection,
} from "./executeDraftSelection";

export type GMAIDraftCandidate = {
  prospectId: string;
  position: string;
  scoutingReport: GMAmateurScoutingReport;
  talentScore: number;
  organizationalNeed: number;
  uncertaintyPenalty: number;
  score: number;
};

function positionGroup(position: string): string {
  const normalized = position.toUpperCase();

  return ["P", "SP", "RP", "CP"].includes(normalized)
    ? "P"
    : normalized;
}

export function rankAIDraftCandidates(
  universe: GMUniverse,
  teamId: number,
  franchiseSeed: string
): GMAIDraftCandidate[] {
  const draft = universe.amateurDraft;

  if (!draft || draft.season !== universe.season) {
    throw new Error("Current amateur draft unavailable.");
  }

  if (
    draft.status !== "scouting" &&
    draft.status !== "in-progress"
  ) {
    throw new Error("Draft scouting is not active.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("Missing AI draft seed.");
  }

  const team = universe.teams.find(
    item => item.id === teamId
  );

  if (!team) {
    throw new Error("Unknown drafting organization.");
  }

  const positionalCounts = new Map<string, number>();

  for (const player of universe.players) {
    if (player.organizationId !== teamId) {
      continue;
    }

    const group = positionGroup(player.position);

    positionalCounts.set(
      group,
      (positionalCounts.get(group) ?? 0) + 1
    );
  }

  for (const prospect of draft.prospects) {
    if (
      prospect.draftedByTeamId !== teamId ||
      prospect.status !== "drafted"
    ) {
      continue;
    }

    const group = positionGroup(prospect.position);

    positionalCounts.set(
      group,
      (positionalCounts.get(group) ?? 0) + 1
    );
  }

  const reports = new Map<
    string,
    GMAmateurScoutingReport
  >();

  for (const report of draft.scoutingReports) {
    if (report.teamId !== teamId) {
      continue;
    }

    if (reports.has(report.prospectId)) {
      throw new Error("Duplicate AI scouting reports.");
    }

    reports.set(report.prospectId, report);
  }

  const candidates: GMAIDraftCandidate[] = [];

  for (const prospect of draft.prospects) {
    if (
      prospect.status !== "available" ||
      prospect.draftedByTeamId !== null ||
      prospect.signedPlayerId !== null ||
      prospect.draftSeason !== universe.season
    ) {
      continue;
    }

    const report =
      reports.get(prospect.id) ??
      evaluateAmateurProspect(
        universe,
        prospect.id,
        teamId,
        franchiseSeed,
        {
          scoutingQuality: 50,
          observationCount: 1,
        }
      );

    const current = report.currentTalentEstimate;
    const potential = report.potentialTalentEstimate;

    if (current === null || potential === null) {
      continue;
    }

    if (
      !Number.isFinite(current) ||
      !Number.isFinite(potential) ||
      current < 20 ||
      potential > 80 ||
      current > potential ||
      !Number.isFinite(report.confidence) ||
      report.confidence < 0 ||
      report.confidence > 100 ||
      report.evaluatedDate > universe.currentDate
    ) {
      throw new Error("Invalid AI scouting evaluation.");
    }

    const group = positionGroup(prospect.position);

    const count = positionalCounts.get(group) ?? 0;

    const target = group === "P" ? 100 : 15;

    const organizationalNeed = Math.max(
      -3,
      Math.min(
        3,
        (1 - count / target) * 3
      )
    );

    const talentScore =
      potential * 0.75 +
      current * 0.25;

    const uncertaintyPenalty =
      (100 - report.confidence) * 0.035;

    candidates.push({
      prospectId: prospect.id,
      position: prospect.position,
      scoutingReport: report,
      talentScore,
      organizationalNeed,
      uncertaintyPenalty,
      score:
        talentScore +
        organizationalNeed -
        uncertaintyPenalty,
    });
  }

  return candidates.sort(
    (a, b) =>
      b.score - a.score ||
      b.talentScore - a.talentScore ||
      a.prospectId.localeCompare(b.prospectId)
  );
}

export function executeAIDraftSelection(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string
) {
  if (
    !universe.teams.some(
      team => team.id === humanTeamId
    )
  ) {
    throw new Error("Unknown human organization.");
  }

  const pick = getCurrentDraftPick(universe);

  if (!pick) {
    throw new Error("No active draft selection.");
  }

  if (
    !isManagementActionAuthorized(
      universe,
      humanTeamId,
      pick.selectingTeamId,
      "amateurDraft",
      "ai"
    )
  ) {
    throw new Error(
      "AI cannot execute the human organization's draft pick."
    );
  }

  const candidates = rankAIDraftCandidates(
    universe,
    pick.selectingTeamId,
    franchiseSeed
  );

  const candidate = candidates[0];

  if (!candidate) {
    throw new Error("No evaluated amateur prospects available.");
  }

  const result = executeDraftSelection(
    universe,
    pick.selectingTeamId,
    pick.id,
    candidate.prospectId
  );

  return {
    ...result,
    candidate,
  };
}
