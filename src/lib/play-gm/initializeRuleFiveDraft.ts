import type { GMUniverse } from "./universeTypes";

import type {
  GMRuleFiveDraftPick,
} from "./ruleFiveDraftTypes";

import {
  isRuleFiveDraftDay,
} from "./ruleFiveDraftCalendar";

export type GMRuleFiveStanding = {
  teamId: number;
  wins: number;
  losses: number;
};

export function buildRuleFiveDraftOrder(
  universe: GMUniverse,
  standings: readonly GMRuleFiveStanding[]
): number[] {
  const teamIds = new Set(
    universe.teams.map(team => team.id)
  );

  if (
    universe.teams.length !== 30 ||
    teamIds.size !== 30 ||
    standings.length !== 30
  ) {
    throw new Error(
      "Rule 5 draft requires all 30 MLB organizations."
    );
  }

  const processed = new Set<number>();

  for (const standing of standings) {
    if (
      !teamIds.has(standing.teamId) ||
      processed.has(standing.teamId)
    ) {
      throw new Error(
        "Invalid Rule 5 standings organization."
      );
    }

    if (
      !Number.isSafeInteger(standing.wins) ||
      !Number.isSafeInteger(standing.losses) ||
      standing.wins < 0 ||
      standing.losses < 0 ||
      standing.wins + standing.losses <= 0
    ) {
      throw new Error(
        "Invalid Rule 5 standings record."
      );
    }

    processed.add(standing.teamId);
  }

  return standings
    .slice()
    .sort((a, b) => {
      const aPercentage =
        a.wins / (a.wins + a.losses);

      const bPercentage =
        b.wins / (b.wins + b.losses);

      return (
        aPercentage - bPercentage ||
        a.teamId - b.teamId
      );
    })
    .map(standing => standing.teamId);
}

export function initializeRuleFiveDraft(
  universe: GMUniverse,
  standings: readonly GMRuleFiveStanding[]
): GMUniverse {
  const draft = universe.ruleFiveDraft;

  if (!draft || draft.season !== universe.season) {
    throw new Error(
      "Rule 5 draft calendar not initialized."
    );
  }

  if (!isRuleFiveDraftDay(universe)) {
    throw new Error(
      "Rule 5 draft cannot begin on this date."
    );
  }

  if (draft.status === "in-progress") {
    if (
      draft.picks.length === 0 ||
      draft.currentSelectionNumber === null
    ) {
      throw new Error(
        "Invalid active Rule 5 draft state."
      );
    }

    return universe;
  }

  if (draft.status !== "ready") {
    throw new Error(
      "Rule 5 draft protection not finalized."
    );
  }

  if (
    draft.picks.length !== 0 ||
    draft.currentSelectionNumber !== null ||
    draft.completedDate !== null
  ) {
    throw new Error(
      "Conflicting Rule 5 draft initialization."
    );
  }

  const order = buildRuleFiveDraftOrder(
    universe,
    standings
  );

  const updated = structuredClone(universe);

  const picks: GMRuleFiveDraftPick[] =
    order.map((teamId, index) => ({
      id:
        "rule-five-" +
        universe.season +
        "-" +
        (index + 1),
      selectionNumber: index + 1,
      teamId,
      status: "pending",
      playerId: null,
      originalOrganizationId: null,
      selectionDate: null,
    }));

  updated.ruleFiveDraft!.picks = picks;

  updated.ruleFiveDraft!.status =
    "in-progress";

  updated.ruleFiveDraft!.currentSelectionNumber = 1;

  return updated;
}

export function getCurrentRuleFiveDraftPick(
  universe: GMUniverse
): GMRuleFiveDraftPick | null {
  const draft = universe.ruleFiveDraft;

  if (
    !draft ||
    draft.status !== "in-progress" ||
    draft.currentSelectionNumber === null
  ) {
    return null;
  }

  const pick = draft.picks.find(
    entry =>
      entry.selectionNumber ===
        draft.currentSelectionNumber
  );

  if (!pick || pick.status !== "pending") {
    throw new Error(
      "Invalid current Rule 5 selection."
    );
  }

  return pick;
}
