import { archiveRuleFiveDraft } from "./integrateFranchiseRuleFive";
import { validateSeasonRolloverContinuity } from "./validateSeasonRolloverContinuity";
import type {
  GMUniverse,
} from "./universeTypes";

import {
  archiveCompletedSeason,
} from "./archiveCompletedSeason";

import {
  evaluateOffseasonTransition,
  getOffseasonStartDate,
} from "./evaluateOffseasonTransition";

export type GMSeasonRolloverResult = {
  universe: GMUniverse;
  previousSeason: number;
  nextSeason: number;
  transitionDate: string;
  archiveCreated: boolean;
};

export function rolloverFranchiseSeason(
  universe: GMUniverse,
  transitionDate: string
): GMSeasonRolloverResult {
  const postseason = universe.postseason;

  if (
    !postseason ||
    postseason.season !== universe.season ||
    postseason.status !== "completed" ||
    !postseason.completedDate
  ) {
    throw new Error("Completed postseason required for rollover.");
  }

  const offseasonStart =
    getOffseasonStartDate(
      postseason.completedDate
    );

  if (transitionDate !== offseasonStart) {
    throw new Error(
      "Season rollover must occur at the offseason boundary."
    );
  }

  const nextCalendarDate =
    getOffseasonStartDate(
      universe.currentDate
    );

  if (
    transitionDate !== nextCalendarDate &&
    transitionDate !== universe.currentDate
  ) {
    throw new Error(
      "Season rollover cannot skip franchise calendar days."
    );
  }

  if (
    universe.amateurDraft &&
    (
      universe.amateurDraft.season !== universe.season ||
      universe.amateurDraft.status !== "completed"
    )
  ) {
    throw new Error(
      "Resolve the current amateur draft before season rollover."
    );
  }

  const archiveExists =
    universe.seasonHistory?.archives.some(
      archive => archive.season === universe.season
    ) ?? false;

  const archived =
    archiveCompletedSeason(universe);

  const eligibility =
    evaluateOffseasonTransition(
      archived,
      transitionDate
    );

  if (
    !eligibility.eligible ||
    eligibility.nextSeason === null
  ) {
    throw new Error(
      `Season rollover blocked: ${eligibility.blockers.join(", ")}`
    );
  }

  const ruleFiveArchived =
    archiveRuleFiveDraft(archived);

  const nextUniverse: GMUniverse = {
    ...ruleFiveArchived,
    season: eligibility.nextSeason,
    currentDate: transitionDate,
    gameSimulation: undefined,
    postseason: undefined,
    springTraining: undefined,
    amateurDraft: undefined,
    lastFreeAgencyRoundDate: undefined,
  };

  validateSeasonRolloverContinuity(
    universe,
    nextUniverse
  );

  return {
    universe: nextUniverse,
    previousSeason: universe.season,
    nextSeason: eligibility.nextSeason,
    transitionDate,
    archiveCreated: !archiveExists,
  };
}
