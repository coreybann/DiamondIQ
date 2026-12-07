import type { GMUniverse } from "./universeTypes";

import {
  GM_RULE_FIVE_DRAFT_RULES,
} from "./ruleFiveDraftTypes";

import {
  isRuleFiveDraftDay,
} from "./ruleFiveDraftCalendar";

import {
  getCurrentRuleFiveDraftPick,
} from "./initializeRuleFiveDraft";

import {
  evaluateRuleFiveEligibility,
} from "./evaluateRuleFiveEligibility";

export type GMRuleFiveSelectionValidation = {
  valid: boolean;
  reason: string | null;
  originalOrganizationId: number | null;
};

export function validateRuleFiveDraftSelection(
  universe: GMUniverse,
  selectingTeamId: number,
  playerId: number
): GMRuleFiveSelectionValidation {
  function reject(
    reason: string
  ): GMRuleFiveSelectionValidation {
    return {
      valid: false,
      reason,
      originalOrganizationId: null,
    };
  }

  const draft = universe.ruleFiveDraft;

  if (
    !draft ||
    draft.status !== "in-progress" ||
    draft.season !== universe.season ||
    !isRuleFiveDraftDay(universe)
  ) {
    return reject("Rule 5 draft is not active.");
  }

  const team = universe.teams.find(
    entry => entry.id === selectingTeamId
  );

  if (!team) {
    return reject("Selecting organization not found.");
  }

  const pick = getCurrentRuleFiveDraftPick(universe);

  if (!pick || pick.teamId !== selectingTeamId) {
    return reject("Organization is not on the clock.");
  }

  if (draft.picks.some(
    entry =>
      entry.teamId === selectingTeamId &&
      entry.status === "passed"
  )) {
    return reject(
      "Organization has already passed."
    );
  }

  const fortyManCount = universe.players.filter(
    player =>
      player.organizationId === selectingTeamId &&
      player.onFortyMan
  ).length;

  if (
    fortyManCount >=
      GM_RULE_FIVE_DRAFT_RULES.maximumFortyManRosterSize
  ) {
    return reject("Selecting organization has a full 40-man roster.");
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (!player) {
    return reject("Player not found.");
  }

  if (player.organizationId === null) {
    return reject("Player is not under organization control.");
  }

  if (player.organizationId === selectingTeamId) {
    return reject("Organization cannot select its own player.");
  }

  if (draft.picks.some(
    entry =>
      entry.status === "selected" &&
      entry.playerId === playerId
  )) {
    return reject("Player has already been selected.");
  }

  const records = draft.eligibilityRecords.filter(
    record => record.playerId === playerId
  );

  if (records.length !== 1) {
    return reject(
      "Player lacks a unique finalized eligibility record."
    );
  }

  const record = records[0];

  if (!record.eligible || record.protected) {
    return reject(
      "Player was not exposed at the protection deadline."
    );
  }

  if (record.organizationId !== player.organizationId) {
    return reject(
      "Player ownership changed after eligibility finalization."
    );
  }

  if (
    player.onFortyMan ||
    player.onActiveRoster ||
    player.rosterStatus !== "minor-league"
  ) {
    return reject(
      "Player is not currently an exposed minor leaguer."
    );
  }

  const liveEligibility =
    evaluateRuleFiveEligibility(
      universe,
      player.organizationId,
      player.id
    );

  if (
    !liveEligibility.eligible ||
    liveEligibility.protected
  ) {
    return reject(liveEligibility.reason);
  }

  return {
    valid: true,
    reason: null,
    originalOrganizationId: player.organizationId,
  };
}
