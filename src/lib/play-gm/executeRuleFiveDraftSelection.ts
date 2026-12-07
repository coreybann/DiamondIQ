import type { GMUniverse } from "./universeTypes";

import {
  GM_RULE_FIVE_DRAFT_RULES as RULES,
  type GMRuleFiveDraftPick,
} from "./ruleFiveDraftTypes";

import {
  validateRuleFiveDraftSelection,
} from "./validateRuleFiveDraftSelection";

import {
  getCurrentRuleFiveDraftPick,
} from "./initializeRuleFiveDraft";

import {
  isRuleFiveDraftDay,
} from "./ruleFiveDraftCalendar";

import {
  validateUniverseRosters,
} from "./validateUniverseRosters";

function advanceRuleFiveSelection(
  universe: GMUniverse
): void {
  const draft = universe.ruleFiveDraft!;

  const next = draft.picks.find(
    pick => pick.status === "pending"
  );

  if (next) {
    draft.currentSelectionNumber =
      next.selectionNumber;
    return;
  }

  const passedTeams = new Set(
    draft.picks
      .filter(pick => pick.status === "passed")
      .map(pick => pick.teamId)
  );

  const remainingTeams = draft.picks
    .slice(0, 30)
    .map(pick => pick.teamId)
    .filter(teamId =>
      !passedTeams.has(teamId) &&
      universe.players.filter(
        player =>
          player.organizationId === teamId &&
          player.onFortyMan
      ).length < RULES.maximumFortyManRosterSize
    );

  if (remainingTeams.length === 0) {
    draft.status = "completed";
    draft.currentSelectionNumber = null;
    draft.completedDate = universe.currentDate;
    return;
  }

  const firstSelectionNumber =
    draft.picks.length + 1;

  const nextRound: GMRuleFiveDraftPick[] =
    remainingTeams.map((teamId, index) => ({
      id:
        "rule-five-" +
        draft.season +
        "-" +
        (firstSelectionNumber + index),
      selectionNumber:
        firstSelectionNumber + index,
      teamId,
      status: "pending",
      playerId: null,
      originalOrganizationId: null,
      selectionDate: null,
    }));

  draft.picks.push(...nextRound);

  draft.currentSelectionNumber =
    firstSelectionNumber;
}

export function executeRuleFiveDraftSelection(
  universe: GMUniverse,
  selectingTeamId: number,
  playerId: number,
  minimumSalaryMillions: number = 0.8
): GMUniverse {
  const validation =
    validateRuleFiveDraftSelection(
      universe,
      selectingTeamId,
      playerId
    );

  if (
    !validation.valid ||
    validation.originalOrganizationId === null
  ) {
    throw new Error(
      validation.reason ?? "Invalid Rule 5 selection."
    );
  }

  if (
    !Number.isFinite(minimumSalaryMillions) ||
    minimumSalaryMillions <= 0
  ) {
    throw new Error("Invalid minimum MLB salary.");
  }

  const updated = structuredClone(universe);

  const originalTeam = updated.teams.find(
    team =>
      team.id === validation.originalOrganizationId
  )!;

  const selectingTeam = updated.teams.find(
    team => team.id === selectingTeamId
  )!;

  const player = updated.players.find(
    entry => entry.id === playerId
  )!;

  const pick =
    getCurrentRuleFiveDraftPick(updated)!;

  if (
    player.contractTerms ||
    (
      player.contractOption &&
      ["pending", "exercised"].includes(
        player.contractOption.status
      )
    ) ||
    (updated.contractExtensionOffers ?? []).some(
      offer =>
        offer.playerId === playerId &&
        offer.status === "accepted" &&
        offer.startSeason + offer.years >
          updated.season
    )
  ) {
    throw new Error(
      "Existing MLB contract obligations require review."
    );
  }

  if (
    player.salaryMillions !== null &&
    player.salaryMillions !== 0
  ) {
    throw new Error(
      "Existing salary accounting requires review."
    );
  }

  if (
    !Number.isFinite(selectingTeam.payrollMillions) ||
    selectingTeam.payrollMillions < 0
  ) {
    throw new Error(
      "Invalid receiving organization payroll."
    );
  }

  originalTeam.playerIds =
    originalTeam.playerIds.filter(
      id => id !== playerId
    );

  selectingTeam.playerIds.push(playerId);

  player.organizationId = selectingTeamId;
  player.onFortyMan = true;
  player.onActiveRoster = false;
  player.rosterStatus = "40-man";

  player.salaryMillions = minimumSalaryMillions;
  player.salaryType = "simulated";
  player.contractStatus = "Major League Contract";

  player.contractTerms = {
    startSeason: updated.season,
    endSeason: updated.season,
    guaranteedYears: 1,
    annualSalaryMillions: minimumSalaryMillions,
    signedDate: updated.currentDate,
    source: "simulated-contract",
  };

  delete player.contractOption;

  if (player.minorLeagueContract?.status === "active") {
    player.minorLeagueContract.status = "selected";
  }

  selectingTeam.payrollMillions = Number(
    (
      selectingTeam.payrollMillions +
      minimumSalaryMillions
    ).toFixed(3)
  );

  updated.ruleFiveRosterObligations ??= [];

  updated.ruleFiveRosterObligations.push({
    id: crypto.randomUUID(),
    playerId,
    draftSeason: updated.season,
    requiredRosterSeason: updated.season,
    originalOrganizationId: originalTeam.id,
    selectingOrganizationId: selectingTeamId,
    currentOrganizationId: selectingTeamId,
    selectionDate: updated.currentDate,
    selectionFeeMillions: RULES.selectionFeeMillions,
    returnFeeMillions: RULES.returnFeeMillions,
    requiredActiveRosterDays:
      RULES.minimumActiveRosterDays,
    accumulatedActiveRosterDays: 0,
    accumulatedInjuredListDays: 0,
    lastProcessedDate: null,
    status: "active",
    resolvedDate: null,
  });

  pick.status = "selected";
  pick.playerId = playerId;
  pick.originalOrganizationId = originalTeam.id;
  pick.selectionDate = updated.currentDate;

  updated.transactions.push({
    id: crypto.randomUUID(),
    date: updated.currentDate,
    type: "roster-move",
    teamIds: [
      originalTeam.id,
      selectingTeamId,
    ],
    playerIds: [playerId],
    description:
      selectingTeam.name +
      " selected " +
      player.name +
      " from " +
      originalTeam.name +
      " in the Rule 5 Draft for $" +
      RULES.selectionFeeMillions.toFixed(3) +
      "M.",
  });

  advanceRuleFiveSelection(updated);

  validateUniverseRosters(
    updated.teams,
    updated.players
  );

  return updated;
}

export function passRuleFiveDraftSelection(
  universe: GMUniverse,
  teamId: number
): GMUniverse {
  if (!isRuleFiveDraftDay(universe)) {
    throw new Error("Rule 5 draft is not active.");
  }

  const pick =
    getCurrentRuleFiveDraftPick(universe);

  if (!pick || pick.teamId !== teamId) {
    throw new Error(
      "Organization is not on the clock."
    );
  }

  const updated = structuredClone(universe);

  const updatedPick =
    getCurrentRuleFiveDraftPick(updated)!;

  updatedPick.status = "passed";
  updatedPick.selectionDate = updated.currentDate;

  advanceRuleFiveSelection(updated);

  return updated;
}
