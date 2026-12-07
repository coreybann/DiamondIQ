import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMDraftPick,
  GMAmateurProspect,
  GMDraftSigningRecord,
} from "./amateurDraftTypes";

import {
  validateDraftSelection,
  getCurrentDraftPick,
} from "./validateDraftSelection";

export type GMDraftSelectionResult = {
  universe: GMUniverse;
  pick: GMDraftPick;
  prospect: GMAmateurProspect;
  signing: GMDraftSigningRecord;
  nextPick: GMDraftPick | null;
  draftSelectionsCompleted: boolean;
};

export function executeDraftSelection(
  universe: GMUniverse,
  teamId: number,
  pickId: string,
  prospectId: string
): GMDraftSelectionResult {
  const eligibility = validateDraftSelection(
    universe,
    teamId,
    pickId,
    prospectId
  );

  if (!eligibility.eligible) {
    throw new Error(
      eligibility.reason ??
      "Invalid amateur draft selection."
    );
  }

  const draft = universe.amateurDraft!;

  const originalPick = draft.picks.find(
    item => item.id === pickId
  )!;

  const originalProspect = draft.prospects.find(
    item => item.id === prospectId
  )!;

  const pick: GMDraftPick = {
    ...originalPick,
    status: "selected",
    prospectId,
    selectionDate: universe.currentDate,
  };

  const prospect: GMAmateurProspect = {
    ...originalProspect,
    status: "drafted",
    draftedByTeamId: teamId,
    signedPlayerId: null,
  };

  const signing: GMDraftSigningRecord = {
    prospectId,
    pickId,
    teamId,
    status: "pending",
    signingBonusMillions: null,
    signedDate: null,
    playerId: null,
  };

  const picks = draft.picks.map(item =>
    item.id === pickId
      ? pick
      : item
  );

  const draftSelectionsCompleted =
    picks.every(
      item => item.status !== "pending"
    );

  const updatedUniverse: GMUniverse = {
    ...universe,
    amateurDraft: {
      ...draft,
      picks,
      prospects: draft.prospects.map(item =>
        item.id === prospectId
          ? prospect
          : item
      ),
      signings: [
        ...draft.signings,
        signing,
      ],
    },
  };

  return {
    universe: updatedUniverse,
    pick,
    prospect,
    signing,
    nextPick: getCurrentDraftPick(
      updatedUniverse
    ),
    draftSelectionsCompleted,
  };
}
