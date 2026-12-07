import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMDraftPick,
} from "./amateurDraftTypes";

import type {
  GMDraftLotteryTeam,
} from "./evaluateDraftLottery";

import {
  simulateDraftLottery,
} from "./evaluateDraftLottery";

import {
  initializeAmateurDraft,
} from "./initializeAmateurDraft";

import {
  MLB_AMATEUR_DRAFT_RULES,
} from "./amateurDraftRules";

export type GMDraftOrderTeam =
  GMDraftLotteryTeam & {
    postseasonFinish?: number;
  };

export function initializeDraftOrder(
  universe: GMUniverse,
  standings: readonly GMDraftOrderTeam[],
  franchiseSeed: string
): GMUniverse {
  const current = initializeAmateurDraft(universe);
  const draft = current.amateurDraft!;

  if (draft.picks.length > 0) {
    return current;
  }

  if (
    draft.status !== "scheduled" &&
    draft.status !== "scouting"
  ) {
    throw new Error(
      "Draft order must be initialized before selections."
    );
  }

  if (
    draft.draftStartDate !== null &&
    current.currentDate >= draft.draftStartDate
  ) {
    throw new Error("Draft order initialization deadline passed.");
  }

  const organizationIds = new Set(
    current.teams.map(team => team.id)
  );

  if (
    standings.length !== 30 ||
    new Set(
      standings.map(team => team.teamId)
    ).size !== 30 ||
    standings.some(
      team => !organizationIds.has(team.teamId)
    )
  ) {
    throw new Error(
      "Draft standings do not match franchise organizations."
    );
  }

  const lottery = simulateDraftLottery(
    current.season,
    standings,
    franchiseSeed
  );

  const compareRecords = (
    a: GMDraftOrderTeam,
    b: GMDraftOrderTeam
  ): number =>
    (
      a.wins / (a.wins + a.losses) -
      b.wins / (b.wins + b.losses)
    ) ||
    a.teamId - b.teamId;

  const nonPostseason = standings
    .filter(team => !team.madePostseason)
    .sort(compareRecords);

  const postseason = standings
    .filter(team => team.madePostseason);

  for (const team of postseason) {
    if (
      team.postseasonFinish !== undefined &&
      (
        !Number.isSafeInteger(team.postseasonFinish) ||
        team.postseasonFinish < 1 ||
        team.postseasonFinish > 12
      )
    ) {
      throw new Error("Invalid postseason finish.");
    }
  }

  const knownFinishes = postseason.filter(
    team => team.postseasonFinish !== undefined
  );

  if (
    knownFinishes.length !== 0 &&
    knownFinishes.length !== postseason.length
  ) {
    throw new Error(
      "Postseason finishes must be complete when supplied."
    );
  }

  if (
    knownFinishes.length > 0 &&
    new Set(
      knownFinishes.map(team => team.postseasonFinish)
    ).size !== 12
  ) {
    throw new Error("Duplicate postseason finishes.");
  }

  postseason.sort((a, b) =>
    (
      a.postseasonFinish !== undefined &&
      b.postseasonFinish !== undefined
        ? b.postseasonFinish - a.postseasonFinish
        : 0
    ) ||
    compareRecords(a, b)
  );

  const postseasonIds = postseason.map(
    team => team.teamId
  );

  const winners = new Set(
    lottery.winningTeamIds
  );

  const firstRoundOrder = [
    ...lottery.winningTeamIds,
    ...nonPostseason
      .filter(team => !winners.has(team.teamId))
      .map(team => team.teamId),
    ...postseasonIds,
  ];

  // Subsequent rounds do not repeat lottery ordering.
  const laterRoundOrder = [
    ...nonPostseason.map(team => team.teamId),
    ...postseasonIds,
  ];

  const picks: GMDraftPick[] = [];

  for (
    let round = 1;
    round <= MLB_AMATEUR_DRAFT_RULES.standardRounds;
    round++
  ) {
    const order =
      round === 1
        ? firstRoundOrder
        : laterRoundOrder;

    for (const teamId of order) {
      const overallPick = picks.length + 1;

      picks.push({
        id: `draft-${current.season}-pick-${overallPick}`,
        season: current.season,
        round,
        overallPick,
        originalTeamId: teamId,
        selectingTeamId: teamId,
        slotValueMillions: null,
        status: "pending",
        prospectId: null,
        selectionDate: null,
      });
    }
  }

  return {
    ...current,
    amateurDraft: {
      ...draft,
      picks,
      draftOrderSource: "simulated",
      lotteryWinningTeamIds: [
        ...lottery.winningTeamIds,
      ],
    },
  };
}
