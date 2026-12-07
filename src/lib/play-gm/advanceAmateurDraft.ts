import {
  isManagementActionAuthorized,
  assertManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMDraftPick,
} from "./amateurDraftTypes";

import {
  getCurrentDraftPick,
} from "./validateDraftSelection";

import {
  executeDraftSelection,
} from "./executeDraftSelection";

import {
  executeAIDraftSelection,
} from "./evaluateAIDraftSelection";

export type GMDraftProgressionStatus =
  | "awaiting-human"
  | "selections-completed"
  | "selection-limit";

export type GMDraftProgressionResult = {
  universe: GMUniverse;
  status: GMDraftProgressionStatus;
  aiSelections: number;
  humanSelections: number;
  completedPickIds: string[];
  nextPick: GMDraftPick | null;
};

export function advanceAmateurDraft(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string,
  maxAISelections = 600
): GMDraftProgressionResult {
  if (
    !universe.teams.some(
      team => team.id === humanTeamId
    )
  ) {
    throw new Error("Unknown human organization.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("Missing draft progression seed.");
  }

  if (
    !Number.isSafeInteger(maxAISelections) ||
    maxAISelections < 1 ||
    maxAISelections > 600
  ) {
    throw new Error("Invalid draft progression limit.");
  }

  const draft = universe.amateurDraft;

  if (
    !draft ||
    draft.season !== universe.season ||
    draft.status !== "in-progress" ||
    draft.picks.length === 0
  ) {
    throw new Error("Active amateur draft unavailable.");
  }

  let current = universe;

  const completedPickIds: string[] = [];

  while (true) {
    const pick = getCurrentDraftPick(current);

    if (!pick) {
      return {
        universe: current,
        status: "selections-completed",
        aiSelections: completedPickIds.length,
        humanSelections: 0,
        completedPickIds,
        nextPick: null,
      };
    }

    if (
      !isManagementActionAuthorized(
        current,
        humanTeamId,
        pick.selectingTeamId,
        "amateurDraft",
        "ai"
      )
    ) {
      return {
        universe: current,
        status: "awaiting-human",
        aiSelections: completedPickIds.length,
        humanSelections: 0,
        completedPickIds,
        nextPick: pick,
      };
    }

    if (
      completedPickIds.length >= maxAISelections
    ) {
      return {
        universe: current,
        status: "selection-limit",
        aiSelections: completedPickIds.length,
        humanSelections: 0,
        completedPickIds,
        nextPick: pick,
      };
    }

    const result = executeAIDraftSelection(
      current,
      humanTeamId,
      franchiseSeed
    );

    current = result.universe;

    completedPickIds.push(result.pick.id);
  }
}

export function submitHumanDraftSelection(
  universe: GMUniverse,
  humanTeamId: number,
  prospectId: string,
  franchiseSeed: string,
  maxAISelections = 600
): GMDraftProgressionResult {
  const pick = getCurrentDraftPick(universe);

  if (!pick) {
    throw new Error("No active draft selection.");
  }

  if (pick.selectingTeamId !== humanTeamId) {
    throw new Error(
      "Human organization is not on the clock."
    );
  }

  assertManagementActionAuthorized(
    universe,
    humanTeamId,
    humanTeamId,
    "amateurDraft",
    "human"
  );

  const selection = executeDraftSelection(
    universe,
    humanTeamId,
    pick.id,
    prospectId
  );

  const progression = advanceAmateurDraft(
    selection.universe,
    humanTeamId,
    franchiseSeed,
    maxAISelections
  );

  return {
    ...progression,
    humanSelections: 1,
    completedPickIds: [
      selection.pick.id,
      ...progression.completedPickIds,
    ],
  };
}
