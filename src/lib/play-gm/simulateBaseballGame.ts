import type {
  GMScheduledGame,
  GMGameResult,
} from "./gameSimulationTypes";

import type {
  GMPerformanceProfile,
} from "./playerPerformanceProfiles";

import type {
  GMSimulationRandom,
} from "./simulationRandom";

import {
  simulateHalfInning,
  type GMHalfInningResult,
} from "./simulateHalfInning";

export type GMGameTeamInput = {
  teamId: number;
  lineup: readonly GMPerformanceProfile[];
  startingPitcher: GMPerformanceProfile;
  bullpen: readonly GMPerformanceProfile[];
};

export type GMGameInning = {
  inning: number;
  top: GMHalfInningResult;
  bottom: GMHalfInningResult | null;
};

export type GMSimulatedGame = {
  gameId: string;
  result: GMGameResult;
  innings: GMGameInning[];
  homeHits: number;
  awayHits: number;
  homePlateAppearances: number;
  awayPlateAppearances: number;
};

export function simulateBaseballGame(
  game: GMScheduledGame,
  home: GMGameTeamInput,
  away: GMGameTeamInput,
  random: GMSimulationRandom
): GMSimulatedGame {
  if (
    game.status !== "scheduled" ||
    game.result !== null
  ) {
    throw new Error("Game is not eligible for simulation.");
  }

  if (
    home.teamId !== game.homeTeamId ||
    away.teamId !== game.awayTeamId ||
    home.teamId === away.teamId
  ) {
    throw new Error("Game teams do not match schedule.");
  }

  if (
    !Number.isInteger(game.scheduledInnings) ||
    game.scheduledInnings < 1 ||
    game.scheduledInnings > 9
  ) {
    throw new Error("Invalid scheduled innings.");
  }

  const allPlayerIds: number[] = [];

  for (const team of [home, away]) {
    if (team.lineup.length !== 9) {
      throw new Error("Each team requires nine hitters.");
    }

    const ids = [
      ...team.lineup.map(player => player.playerId),
      team.startingPitcher.playerId,
      ...team.bullpen.map(player => player.playerId),
    ];

    if (new Set(ids).size !== ids.length) {
      throw new Error("Duplicate player in game roster.");
    }

    allPlayerIds.push(...ids);
  }

  if (
    new Set(allPlayerIds).size !== allPlayerIds.length
  ) {
    throw new Error("Player cannot represent both teams.");
  }

  function selectPitcher(
    team: GMGameTeamInput,
    inning: number
  ): GMPerformanceProfile {
    if (inning <= 5 || team.bullpen.length === 0) {
      return team.startingPitcher;
    }

    return team.bullpen[
      Math.min(inning - 6, team.bullpen.length - 1)
    ];
  }

  let homeRuns = 0;
  let awayRuns = 0;
  let homeHits = 0;
  let awayHits = 0;
  let homePlateAppearances = 0;
  let awayPlateAppearances = 0;

  let homeBatterIndex = 0;
  let awayBatterIndex = 0;

  const innings: GMGameInning[] = [];

  const regulation = game.scheduledInnings;

  const maximumInnings =
    game.gameType === "spring-training"
      ? regulation
      : 50;

  for (
    let inning = 1;
    inning <= maximumInnings;
    inning++
  ) {
    const extraInning = inning > regulation;

    const useAutomaticRunner =
      extraInning &&
      game.gameType === "regular-season";

    const top = simulateHalfInning(
      away.lineup,
      selectPitcher(home, inning),
      awayBatterIndex,
      random,
      {
        automaticRunnerId: useAutomaticRunner
          ? away.lineup[(awayBatterIndex + 8) % 9].playerId
          : undefined,
      }
    );

    awayRuns += top.runs;
    awayHits += top.hits;
    awayPlateAppearances += top.plateAppearances;
    awayBatterIndex = top.nextBatterIndex;

    if (
      inning >= regulation &&
      homeRuns > awayRuns
    ) {
      innings.push({
        inning,
        top,
        bottom: null,
      });

      break;
    }

    const bottom = simulateHalfInning(
      home.lineup,
      selectPitcher(away, inning),
      homeBatterIndex,
      random,
      {
        automaticRunnerId: useAutomaticRunner
          ? home.lineup[(homeBatterIndex + 8) % 9].playerId
          : undefined,

        runsNeededToWin:
          inning >= regulation
            ? awayRuns - homeRuns + 1
            : undefined,
      }
    );

    homeRuns += bottom.runs;
    homeHits += bottom.hits;
    homePlateAppearances += bottom.plateAppearances;
    homeBatterIndex = bottom.nextBatterIndex;

    innings.push({
      inning,
      top,
      bottom,
    });

    if (
      inning >= regulation &&
      homeRuns !== awayRuns
    ) {
      break;
    }
  }

  const tied = homeRuns === awayRuns;

  if (tied && game.gameType !== "spring-training") {
    throw new Error("Game exceeded extra-inning safety limit.");
  }

  return {
    gameId: game.id,
    result: {
      homeRuns,
      awayRuns,
      innings: innings.length,
      winningTeamId: tied
        ? null
        : homeRuns > awayRuns
          ? home.teamId
          : away.teamId,
      losingTeamId: tied
        ? null
        : homeRuns > awayRuns
          ? away.teamId
          : home.teamId,
      completedDate: game.date,
    },
    innings,
    homeHits,
    awayHits,
    homePlateAppearances,
    awayPlateAppearances,
  };
}
