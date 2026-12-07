import type {
  GMPerformanceProfile,
  GMPlateAppearanceOutcome,
} from "./playerPerformanceProfiles";

import type {
  GMSimulationRandom,
} from "./simulationRandom";

import {
  simulatePlateAppearance,
} from "./calculateMatchupProbabilities";

import {
  createEmptyBaseOutState,
  applyPlateAppearanceOutcome,
  type GMBaseOutState,
} from "./applyPlateAppearanceOutcome";

export type GMPlateAppearanceEvent = {
  batterId: number;
  pitcherId: number;
  outcome: GMPlateAppearanceOutcome;
  outsBefore: number;
  outsAfter: number;
  basesBefore: GMBaseOutState["bases"];
  basesAfter: GMBaseOutState["bases"];
  runsScored: number;
  scoringPlayerIds: number[];
  runsBattedIn: number;
};

export type GMHalfInningResult = {
  runs: number;
  hits: number;
  walks: number;
  strikeouts: number;
  outs: number;
  plateAppearances: number;
  runnersLeftOnBase: number;
  nextBatterIndex: number;
  walkOff: boolean;
  events: GMPlateAppearanceEvent[];
};

export function simulateHalfInning(
  lineup: readonly GMPerformanceProfile[],
  pitcher: GMPerformanceProfile,
  startingBatterIndex: number,
  random: GMSimulationRandom,
  options: {
    automaticRunnerId?: number;
    runsNeededToWin?: number;
  } = {}
): GMHalfInningResult {
  if (
    lineup.length !== 9 ||
    new Set(lineup.map(player => player.playerId)).size !== 9
  ) {
    throw new Error("A lineup requires nine unique hitters.");
  }

  if (
    !Number.isInteger(startingBatterIndex) ||
    startingBatterIndex < 0 ||
    startingBatterIndex >= 9
  ) {
    throw new Error("Invalid starting batter index.");
  }

  if (
    options.runsNeededToWin !== undefined &&
    (
      !Number.isSafeInteger(options.runsNeededToWin) ||
      options.runsNeededToWin <= 0
    )
  ) {
    throw new Error("Invalid walk-off run requirement.");
  }

  let state = createEmptyBaseOutState();

  if (options.automaticRunnerId !== undefined) {
    const expectedRunner =
      lineup[(startingBatterIndex + 8) % 9].playerId;

    if (options.automaticRunnerId !== expectedRunner) {
      throw new Error("Invalid automatic runner.");
    }

    state.bases[1] = options.automaticRunnerId;
  }

  let batterIndex = startingBatterIndex;
  let runs = 0;
  let hits = 0;
  let walks = 0;
  let strikeouts = 0;
  let walkOff = false;

  const events: GMPlateAppearanceEvent[] = [];

  while (state.outs < 3) {
    if (events.length >= 300) {
      throw new Error("Half-inning safety limit exceeded.");
    }

    const batter = lineup[batterIndex];

    const outcome = simulatePlateAppearance(
      batter,
      pitcher,
      random
    );

    const before = state;

    const result = applyPlateAppearanceOutcome(
      state,
      batter.playerId,
      outcome
    );

    state = result.state;

    let scoringPlayerIds = result.scoringPlayerIds;

    if (
      options.runsNeededToWin !== undefined &&
      runs + result.runsScored >= options.runsNeededToWin
    ) {
      walkOff = true;

      if (outcome !== "home-run") {
        scoringPlayerIds = scoringPlayerIds.slice(
          0,
          options.runsNeededToWin - runs
        );
      }
    }

    runs += scoringPlayerIds.length;

    if (
      ["single", "double", "triple", "home-run"]
        .includes(outcome)
    ) {
      hits++;
    }

    if (outcome === "walk") walks++;
    if (outcome === "strikeout") strikeouts++;

    events.push({
      batterId: batter.playerId,
      pitcherId: pitcher.playerId,
      outcome,
      outsBefore: before.outs,
      outsAfter: state.outs,
      basesBefore: [...before.bases],
      basesAfter: [...state.bases],
      runsScored: scoringPlayerIds.length,
      scoringPlayerIds,
      runsBattedIn: scoringPlayerIds.length,
    });

    batterIndex = (batterIndex + 1) % 9;

    if (walkOff) break;
  }

  return {
    runs,
    hits,
    walks,
    strikeouts,
    outs: state.outs,
    plateAppearances: events.length,
    runnersLeftOnBase: walkOff
      ? 0
      : state.bases.filter(id => id !== null).length,
    nextBatterIndex: batterIndex,
    walkOff,
    events,
  };
}
