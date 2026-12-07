import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMDraftPick,
} from "./amateurDraftTypes";

export type GMDraftSelectionEligibility = {
  eligible: boolean;
  reason: string | null;
};

export function getCurrentDraftPick(
  universe: GMUniverse
): GMDraftPick | null {
  const draft = universe.amateurDraft;

  if (!draft || draft.season !== universe.season) {
    return null;
  }

  if (draft.status !== "in-progress") {
    return null;
  }

  if (
    new Set(
      draft.picks.map(pick => pick.id)
    ).size !== draft.picks.length ||
    new Set(
      draft.picks.map(pick => pick.overallPick)
    ).size !== draft.picks.length
  ) {
    throw new Error("Duplicate draft pick inventory.");
  }

  return draft.picks
    .filter(pick => pick.status === "pending")
    .sort(
      (a, b) => a.overallPick - b.overallPick
    )[0] ?? null;
}

export function validateDraftSelection(
  universe: GMUniverse,
  teamId: number,
  pickId: string,
  prospectId: string
): GMDraftSelectionEligibility {
  const reject = (
    reason: string
  ): GMDraftSelectionEligibility => ({
    eligible: false,
    reason,
  });

  const draft = universe.amateurDraft;

  if (!draft || draft.season !== universe.season) {
    return reject("Current amateur draft unavailable.");
  }

  if (draft.status !== "in-progress") {
    return reject("Draft selections are not active.");
  }

  const timestamp = Date.parse(
    universe.currentDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== universe.currentDate
  ) {
    return reject("Invalid draft selection date.");
  }

  if (
    draft.draftStartDate === null ||
    draft.draftEndDate === null ||
    draft.signingDeadline === null
  ) {
    return reject("Draft calendar unavailable.");
  }

  if (
    universe.currentDate < draft.draftStartDate ||
    universe.currentDate > draft.signingDeadline
  ) {
    return reject("Selection outside permitted draft period.");
  }

  if (
    !universe.teams.some(team => team.id === teamId)
  ) {
    return reject("Unknown selecting organization.");
  }

  if (
    draft.draftOrderSource === undefined ||
    draft.bonusPoolSource === undefined
  ) {
    return reject("Draft order or bonus pools unavailable.");
  }

  const picks = draft.picks.filter(
    item => item.id === pickId
  );

  if (picks.length !== 1) {
    return reject("Invalid or duplicate draft pick.");
  }

  const pick = picks[0];

  if (pick.season !== universe.season) {
    return reject("Draft pick season mismatch.");
  }

  if (pick.selectingTeamId !== teamId) {
    return reject("Draft pick belongs to another organization.");
  }

  if (
    pick.status !== "pending" ||
    pick.prospectId !== null ||
    pick.selectionDate !== null
  ) {
    return reject("Draft pick is already resolved.");
  }

  const currentPick = getCurrentDraftPick(universe);

  if (!currentPick || currentPick.id !== pickId) {
    return reject("Organization is not on the clock.");
  }

  const prospects = draft.prospects.filter(
    item => item.id === prospectId
  );

  if (prospects.length !== 1) {
    return reject("Invalid or duplicate amateur prospect.");
  }

  const prospect = prospects[0];

  if (prospect.draftSeason !== universe.season) {
    return reject("Amateur prospect season mismatch.");
  }

  if (
    prospect.status !== "available" ||
    prospect.draftedByTeamId !== null ||
    prospect.signedPlayerId !== null
  ) {
    return reject("Amateur prospect is no longer available.");
  }

  if (
    draft.picks.some(
      item => item.prospectId === prospectId
    ) ||
    draft.signings.some(
      item =>
        item.prospectId === prospectId ||
        item.pickId === pickId
    )
  ) {
    return reject("Existing draft selection or signing record.");
  }

  const pools = draft.bonusPools.filter(
    pool => pool.teamId === teamId
  );

  if (
    pools.length !== 1 ||
    pools[0].allocatedMillions === null ||
    !Number.isFinite(pools[0].allocatedMillions) ||
    pools[0].allocatedMillions < 0
  ) {
    return reject("Organization bonus pool unavailable.");
  }

  if (
    pick.round <= 10 &&
    (
      pick.slotValueMillions === null ||
      !Number.isFinite(pick.slotValueMillions) ||
      pick.slotValueMillions <= 0
    )
  ) {
    return reject("Draft pick slot value unavailable.");
  }

  return {
    eligible: true,
    reason: null,
  };
}
