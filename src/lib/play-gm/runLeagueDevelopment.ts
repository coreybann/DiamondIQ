import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "./loadSimulationPerformanceProfiles";

import {
  initializeDevelopmentTalent,
} from "./initializeDevelopmentTalent";

import {
  processPlayerDevelopment,
} from "./processPlayerDevelopment";

export const DEVELOPMENT_INTERVAL_DAYS = 30;

export type GMLeagueDevelopmentSummary = {
  date: string;
  roundCompleted: boolean;
  totalPlayers: number;
  ratedPlayers: number;
  unratedPlayers: number;
  playersProcessed: number;
  improvedPlayers: number;
  declinedPlayers: number;
  unchangedPlayers: number;
  eventsCreated: number;
};

export type GMLeagueDevelopmentResult = {
  universe: GMUniverse;
  summary: GMLeagueDevelopmentSummary;
};

function parseDate(date: string): number {
  const timestamp = Date.parse(
    date + "T00:00:00Z"
  );

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10)
      !== date
  ) {
    throw new Error("Invalid league development date.");
  }

  return timestamp;
}

export function runLeagueDevelopment(
  universe: GMUniverse,
  profiles: GMLeaguePerformanceProfiles,
  franchiseSeed: string
): GMLeagueDevelopmentResult {
  if (!franchiseSeed.trim()) {
    throw new Error("Missing development franchise seed.");
  }

  const date = universe.currentDate;
  const timestamp = parseDate(date);

  let current = initializeDevelopmentTalent(
    universe,
    profiles
  );

  const state = current.playerDevelopment!;

  const previousDate =
    state.lastProcessedDate ??
    state.initializedDate;

  const elapsedDays = (
    timestamp - parseDate(previousDate)
  ) / 86400000;

  if (elapsedDays < 0) {
    throw new Error("League development cannot process backward.");
  }

  const playerIds = new Set(
    current.players.map(player => player.id)
  );

  const ratedRecords = state.records.filter(
    record =>
      playerIds.has(record.playerId) &&
      record.currentTalent !== null &&
      record.potentialTalent !== null
  );

  const summary: GMLeagueDevelopmentSummary = {
    date,
    roundCompleted: false,
    totalPlayers: current.players.length,
    ratedPlayers: ratedRecords.length,
    unratedPlayers:
      current.players.length - ratedRecords.length,
    playersProcessed: 0,
    improvedPlayers: 0,
    declinedPlayers: 0,
    unchangedPlayers: 0,
    eventsCreated: 0,
  };

  if (elapsedDays < DEVELOPMENT_INTERVAL_DAYS) {
    return { universe: current, summary };
  }

  const eligibleRecords = ratedRecords
    .filter(record => {
      const lastDate =
        record.lastProcessedDate ??
        state.initializedDate;

      const playerElapsedDays = (
        timestamp - parseDate(lastDate)
      ) / 86400000;

      if (playerElapsedDays < 0) {
        throw new Error("Invalid player development chronology.");
      }

      return playerElapsedDays >=
        DEVELOPMENT_INTERVAL_DAYS;
    })
    .sort((a, b) => a.playerId - b.playerId);

  for (const record of eligibleRecords) {
    const result = processPlayerDevelopment(
      current,
      record.playerId,
      franchiseSeed
    );

    current = result.universe;

    if (!result.processed) continue;

    summary.playersProcessed++;
    summary.eventsCreated += result.eventsCreated;

    if (result.talentChange > 0) {
      summary.improvedPlayers++;
    } else if (result.talentChange < 0) {
      summary.declinedPlayers++;
    } else {
      summary.unchangedPlayers++;
    }
  }

  summary.roundCompleted = true;

  return {
    universe: {
      ...current,
      playerDevelopment: {
        ...current.playerDevelopment!,
        lastProcessedDate: date,
      },
    },
    summary,
  };
}
