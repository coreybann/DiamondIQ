import type { GMUniverse } from "./universeTypes";

import type {
  GMLeagueRumor,
  GMLeagueNewsArticle,
} from "./leagueNewsTypes";

import {
  initializeLeagueNews,
  publishLeagueNews,
} from "./manageLeagueNews";

export type GMFreeAgencyRumorInterest = {
  playerId: number;
  interestedTeamId: number;
  interestScore: number;
  relatedEventId: string | null;
};

export const GM_MINIMUM_FREE_AGENCY_RUMOR_INTEREST = 55;
export const GM_FREE_AGENCY_RUMOR_DURATION_DAYS = 7;

function addDays(
  date: string,
  days: number
): string {
  const value = new Date(date);

  if (
    !Number.isFinite(value.getTime()) ||
    value.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid free agency rumor date.");
  }

  value.setUTCDate(
    value.getUTCDate() + days
  );

  return value.toISOString().slice(0, 10);
}

export function buildFreeAgencyRumorArticle(
  universe: GMUniverse,
  rumor: GMLeagueRumor
): GMLeagueNewsArticle {
  const player = universe.players.find(
    row => row.id === rumor.playerId
  );

  if (!player) {
    throw new Error("Unknown free agency rumor player.");
  }

  if (
    rumor.category !== "free-agency-rumor" ||
    rumor.currentTeamId !== null ||
    !rumor.interestedTeamIds.length
  ) {
    throw new Error("Invalid free agency rumor.");
  }

  const teams = rumor.interestedTeamIds.map(
    id =>
      universe.teams.find(
        team => team.id === id
      )?.name ?? "Team " + id
  );

  return {
    id: "news:" + rumor.id,
    season: rumor.season,
    publishedDate: rumor.createdDate,
    category: "free-agency-rumor",
    priority: rumor.credibility >= 80
      ? "major"
      : "notable",
    source: "rumor",
    headline:
      player.name + " drawing free agency interest",
    summary:
      teams.join(", ") +
      (
        teams.length === 1
          ? " is"
          : " are"
      ) +
      " reportedly interested in signing " +
      player.name +
      ". No agreement has been confirmed.",
    teamIds: [...rumor.interestedTeamIds],
    playerIds: [rumor.playerId],
    relatedEventId: rumor.id,
  };
}

export function generateFreeAgencyRumors(
  universe: GMUniverse,
  interests: readonly GMFreeAgencyRumorInterest[]
): GMUniverse {
  const initialized =
    initializeLeagueNews(universe);

  let state = initialized.leagueNews!;

  const groups = new Map<
    number,
    Map<number, GMFreeAgencyRumorInterest>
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
      throw new Error("Invalid free agency interest score.");
    }

    const player = players.get(
      interest.playerId
    );

    if (
      !player ||
      player.organizationId !== null ||
      player.rosterStatus !== "free-agent" ||
      !teamIds.has(interest.interestedTeamId) ||
      interest.interestScore <
        GM_MINIMUM_FREE_AGENCY_RUMOR_INTEREST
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
    const existing = state.rumors.find(
      rumor =>
        rumor.category === "free-agency-rumor" &&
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
      "rumor:free-agency:" +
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
        GM_FREE_AGENCY_RUMOR_DURATION_DAYS
      ),
      category: "free-agency-rumor",
      status: "active",
      playerId,
      currentTeamId: null,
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
      buildFreeAgencyRumorArticle(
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
