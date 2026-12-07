import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMAmateurDraftState,
} from "./amateurDraftTypes";

export function initializeAmateurDraft(
  universe: GMUniverse
): GMUniverse {
  if (
    !Number.isSafeInteger(universe.season) ||
    universe.season < 1965
  ) {
    throw new Error("Invalid amateur draft season.");
  }

  const timestamp = Date.parse(
    universe.currentDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== universe.currentDate
  ) {
    throw new Error("Invalid amateur draft date.");
  }

  const teamIds = universe.teams.map(
    team => team.id
  );

  if (
    teamIds.length !== 30 ||
    new Set(teamIds).size !== 30 ||
    teamIds.some(
      id => !Number.isSafeInteger(id) || id <= 0
    )
  ) {
    throw new Error(
      "Amateur draft requires 30 unique MLB organizations."
    );
  }

  if (universe.amateurDraft) {
    if (
      universe.amateurDraft.season !==
      universe.season
    ) {
      throw new Error(
        "Existing amateur draft requires season rollover."
      );
    }

    return universe;
  }

  const amateurDraft: GMAmateurDraftState = {
    modelVersion: 1,
    season: universe.season,
    initializedDate: universe.currentDate,
    status: "scheduled",
    draftStartDate: null,
    draftEndDate: null,
    signingDeadline: null,
    prospects: [],
    scoutingReports: [],
    picks: [],
    signings: [],
    bonusPools: [...teamIds]
      .sort((a, b) => a - b)
      .map(teamId => ({
        teamId,
        allocatedMillions: null,
        committedMillions: 0,
        spentMillions: 0,
      })),
  };

  return {
    ...universe,
    amateurDraft,
  };
}
