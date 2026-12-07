import { evaluateDFATradeEligibility } from "./evaluateDFATradeEligibility";
import type { GMUniverse } from "./universeTypes";

import type {
  PlayerWarProjection,
} from "./loadPlayerWarProjections";

import {
  evaluateTradePlayerValue,
  type GMTradePlayerValue,
} from "./evaluateTradePlayerValue";

import { evaluateTradeCalendar } from "./evaluateTradeCalendar";
import { runAITradeRound } from "./runAITradeRound";

export function runDailyTradeRound(
  universe: GMUniverse,
  humanTeamId: number,
  projections: ReadonlyMap<number, PlayerWarProjection>,
  historicalWarByPlayer: ReadonlyMap<number, number>,
  forceDFAOnly = false
) {
  const calendar = evaluateTradeCalendar(
    universe.currentDate,
    universe.season
  );

  let expiredNegotiations = 0;

  const current: GMUniverse = {
    ...universe,
    tradeNegotiations:
      (universe.tradeNegotiations ?? []).map(n => {
        if (
          ["accepted", "counteroffer"].includes(n.status) &&
          (
            n.updatedDate !== universe.currentDate ||
            !calendar.tradesAllowed
          )
        ) {
          expiredNegotiations++;

          return {
            ...n,
            status: "withdrawn" as const,
            updatedDate: universe.currentDate,
            reason: "Trade offer expired.",
          };
        }

        return n;
      }),
  };

  const date = new Date(
    universe.currentDate + "T00:00:00Z"
  );

  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const weekday = date.getUTCDay();

  const offseason =
    month >= 11 || month <= 2;

  const deadlinePeriod =
    month === 7 && day >= 15;

  const normalSchedule =
    deadlinePeriod ||
    weekday === 1 ||
    (offseason && weekday === 4);

  const eligibleDFAExists =
    current.players.some(p =>
      p.organizationId !== null &&
      p.organizationId !== humanTeamId &&
      p.rosterStatus === "designated-for-assignment" &&
      evaluateDFATradeEligibility(
        current, p.id, p.organizationId
      ).eligible
    );

  const scheduled = forceDFAOnly
    ? eligibleDFAExists
    : normalSchedule || eligibleDFAExists;

  const dfaOnly =
    forceDFAOnly || !normalSchedule;

  const alreadyTradedToday =
    universe.transactions.some(t =>
      t.type === "trade" &&
      t.date === universe.currentDate &&
      !t.teamIds.includes(humanTeamId)
    );

  const valuations = new Map<number, GMTradePlayerValue>();

  if (
    calendar.tradesAllowed &&
    scheduled &&
    !alreadyTradedToday
  ) {
    for (const player of current.players) {
      if (
        player.organizationId === null ||
        player.organizationId === humanTeamId ||
        player.rosterStatus === "free-agent" ||
        (
          player.rosterStatus === "designated-for-assignment" &&
          !evaluateDFATradeEligibility(
            current,
            player.id,
            player.organizationId
          ).eligible
        )
      ) {
        continue;
      }

      const value = evaluateTradePlayerValue(
        player,
        projections,
        historicalWarByPlayer
      );

      if (value.tradeValue !== null) {
        valuations.set(player.id, value);
      }
    }
  }

  const maxTrades =
    calendar.tradesAllowed &&
    scheduled &&
    !alreadyTradedToday
      ? deadlinePeriod ? 2 : 1
      : 0;

  const round = runAITradeRound(
    current,
    humanTeamId,
    valuations,
    maxTrades,
    dfaOnly
  );

  return {
    universe: round.universe,
    completed: round.completed,
    summary: {
      ...round.summary,
      expiredNegotiations,
      scheduled,
      eligibleDFAExists,
      dfaOnly,
      tradesAllowed: calendar.tradesAllowed,
      valuedPlayers: valuations.size,
    },
  };
}
