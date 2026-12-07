import type { GMUniverse } from "./universeTypes";

import type {
  GMLeagueRumor,
  GMLeagueNewsArticle,
} from "./leagueNewsTypes";

import {
  initializeLeagueNews,
  publishLeagueNews,
} from "./manageLeagueNews";

export type GMTradeRumorInterest = {
  playerId: number;
  interestedTeamId: number;
  interestScore: number;
  relatedEventId: string | null;
};

export const GM_MINIMUM_TRADE_RUMOR_INTEREST = 55;
export const GM_TRADE_RUMOR_DURATION_DAYS = 7;

function addDays(
  date: string,
  days: number
): string {
  const value = new Date(date);

  if (
    !Number.isFinite(value.getTime()) ||
    value.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid trade rumor date.");
  }

  value.setUTCDate(
    value.getUTCDate() + days
  );

  return value.toISOString().slice(0, 10);
}

export function buildTradeRumorArticle(
  universe: GMUniverse,
  rumor: GMLeagueRumor
): GMLeagueNewsArticle {
  const player = universe.players.find(
    row => row.id === rumor.playerId
  );

  if (!player) {
    throw new Error("Unknown trade rumor player.");
  }

  const teams = rumor.interestedTeamIds.map(
    id =>
      universe.teams.find(
        team => team.id === id
      )?.name ?? "Team " + id
  );

  const currentTeam =
    universe.teams.find(
      team => team.id === rumor.currentTeamId
    )?.name;

  return {
    id: "news:" + rumor.id,
    season: rumor.season,
    publishedDate: rumor.createdDate,
    category: "trade-rumor",
    priority: rumor.credibility >= 80
      ? "major"
      : "notable",
    source: "rumor",
    headline:
      player.name + " drawing trade interest",
    summary:
      teams.join(", ") +
      (
        teams.length === 1
          ? " is"
          : " are"
      ) +
      " reportedly interested in acquiring " +
      player.name +
      (
        currentTeam
          ? " from the " + currentTeam
          : ""
      ) +
      ". No trade has been confirmed.",
    teamIds: [...new Set([
      ...(
        rumor.currentTeamId === null
          ? []
          : [rumor.currentTeamId]
      ),
      ...rumor.interestedTeamIds,
    ])],
    playerIds: [rumor.playerId],
    relatedEventId: rumor.id,
  };
}

export function generateTradeRumors(
  universe: GMUniverse,
  interests: readonly GMTradeRumorInterest[]
): GMUniverse {
  const initialized =
    initializeLeagueNews(universe);

  let state = initialized.leagueNews!;

  const groups = new Map<
    number,
    Map<number, GMTradeRumorInterest>
  >();

  const players = new Map(
    universe.players.map(
      player => [player.id, player]
    )
  );

  const teamIds = new Set(
    universe.teams.map(team => team.id)
  );

  for (const interest of interests) {
    if (
      !Number.isFinite(interest.interestScore) ||
      interest.interestScore < 0 ||
      interest.interestScore > 100
    ) {
      throw new Error("Invalid trade interest score.");
    }

    const player = players.get(
      interest.playerId
    );

    if (
      !player ||
      player.organizationId === null ||
      player.rosterStatus === "free-agent" ||
      !teamIds.has(player.organizationId) ||
      !teamIds.has(interest.interestedTeamId) ||
      player.organizationId ===
        interest.interestedTeamId ||
      interest.interestScore <
        GM_MINIMUM_TRADE_RUMOR_INTEREST
    ) {
      continue;
    }

    let group = groups.get(player.id);

    if (!group) {
      group = new Map();
      groups.set(player.id, group);
    }

    const previous = group.get(
      interest.interestedTeamId
    );

    if (
      !previous ||
      interest.interestScore >
        previous.interestScore
    ) {
      group.set(
        interest.interestedTeamId,
        interest
      );
    }
  }

  for (
    const [playerId, group] of
    [...groups.entries()].sort(
      (a, b) => a[0] - b[0]
    )
  ) {
    const player = players.get(playerId)!;

    const existing = state.rumors.find(
      rumor =>
        rumor.category === "trade-rumor" &&
        rumor.playerId === playerId &&
        rumor.status === "active"
    );

    if (existing) continue;

    const ranked = [...group.values()].sort(
      (a, b) =>
        b.interestScore - a.interestScore ||
        a.interestedTeamId -
          b.interestedTeamId
    );

    const strongest = ranked[0];

    const interestedTeamIds = ranked.map(
      row => row.interestedTeamId
    );

    const credibility = Math.min(
      95,
      Math.round(
        strongest.interestScore * 0.8 +
        Math.min(
          15,
          interestedTeamIds.length * 5
        )
      )
    );

    const id =
      "rumor:trade:" +
      universe.season + ":" +
      playerId + ":" +
      universe.currentDate;

    if (
      state.rumors.some(
        rumor => rumor.id === id
      )
    ) {
      continue;
    }

    const rumor: GMLeagueRumor = {
      id,
      season: universe.season,
      createdDate: universe.currentDate,
      updatedDate: universe.currentDate,
      expirationDate: addDays(
        universe.currentDate,
        GM_TRADE_RUMOR_DURATION_DAYS
      ),
      category: "trade-rumor",
      status: "active",
      playerId,
      currentTeamId: player.organizationId,
      interestedTeamIds,
      credibility,
      relatedEventId:
        strongest.relatedEventId,
      resolvedDate: null,
    };

    state = publishLeagueNews(
      {
        ...state,
        rumors: [...state.rumors, rumor],
      },
      buildTradeRumorArticle(
        initialized,
        rumor
      ),
      universe.currentDate
    );
  }

  return state === initialized.leagueNews
    ? initialized
    : {
        ...initialized,
        leagueNews: state,
      };
}
