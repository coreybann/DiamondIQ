import type { GMUniverse } from "./universeTypes";

import type {
  GMLeagueNewsArticle,
} from "./leagueNewsTypes";

import type {
  GMCareerMilestone,
} from "./playerCareerHistoryTypes";

import {
  initializeLeagueNews,
  publishLeagueNews,
} from "./manageLeagueNews";

export type GMPlayerHealthNewsEvent = {
  id: string;
  season: number;
  date: string;
  playerId: number;
  teamId: number | null;
  type: "injury" | "recovery";
  injuryName: string | null;
  expectedRecoveryDays: number | null;
};

function getPlayerName(
  universe: GMUniverse,
  playerId: number
): string {
  return universe.players.find(
    player => player.id === playerId
  )?.name ??
    universe.playerCareerHistory?.players.find(
      career =>
        career.identity.playerId === playerId
    )?.identity.name ??
    "Player " + playerId;
}

export function buildPlayerHealthNews(
  universe: GMUniverse,
  event: GMPlayerHealthNewsEvent
): GMLeagueNewsArticle {
  if (
    !event.id.trim() ||
    !Number.isSafeInteger(event.playerId) ||
    event.playerId <= 0 ||
    !Number.isSafeInteger(event.season) ||
    event.season <= 0 ||
    !["injury", "recovery"].includes(event.type)
  ) {
    throw new Error("Invalid player health event.");
  }

  if (
    event.expectedRecoveryDays !== null &&
    (
      !Number.isSafeInteger(
        event.expectedRecoveryDays
      ) ||
      event.expectedRecoveryDays < 0
    )
  ) {
    throw new Error("Invalid recovery estimate.");
  }

  const playerName = getPlayerName(
    universe,
    event.playerId
  );

  const injuryName =
    event.injuryName?.trim() || "an injury";

  const injured = event.type === "injury";

  let summary = injured
    ? playerName + " is dealing with " +
      injuryName + "."
    : playerName +
      " has recovered from " + injuryName + ".";

  if (
    injured &&
    event.expectedRecoveryDays !== null
  ) {
    summary +=
      " Estimated recovery time: " +
      event.expectedRecoveryDays + " days.";
  }

  return {
    id: "news:health:" + event.id,
    season: event.season,
    publishedDate: event.date,
    category: event.type,
    priority: injured
      ? (
          (event.expectedRecoveryDays ?? 0) >= 60
            ? "major"
            : "notable"
        )
      : "notable",
    source: "official",
    headline: injured
      ? playerName + " suffers injury"
      : playerName + " recovers from injury",
    summary,
    teamIds: event.teamId === null
      ? []
      : [event.teamId],
    playerIds: [event.playerId],
    relatedEventId: "health:" + event.id,
  };
}

export function buildCareerMilestoneNews(
  universe: GMUniverse,
  playerId: number,
  milestone: GMCareerMilestone,
  teamIds: number[] = []
): GMLeagueNewsArticle | null {
  if (milestone.category === "achievement") {
    // Award achievements receive dedicated coverage.
    return null;
  }

  const name = getPlayerName(
    universe,
    playerId
  );

  const category =
    milestone.category === "debut"
      ? "mlb-debut"
      : milestone.category === "retirement"
        ? "retirement"
        : "milestone";

  const headline =
    category === "mlb-debut"
      ? name + " makes MLB debut"
      : category === "retirement"
        ? name + " retires"
        : name + " reaches career milestone";

  return {
    id: "news:career:" + milestone.id,
    season: milestone.season,
    publishedDate: milestone.date,
    category,
    priority: category === "mlb-debut"
      ? "notable"
      : "major",
    source: "official",
    headline,
    summary: milestone.description,
    teamIds: [...new Set(teamIds)],
    playerIds: [playerId],
    relatedEventId:
      "career-milestone:" + milestone.id,
  };
}

export function generatePlayerEventNews(
  universe: GMUniverse,
  healthEvents: readonly GMPlayerHealthNewsEvent[] = []
): GMUniverse {
  const initialized =
    initializeLeagueNews(universe);

  let state = initialized.leagueNews!;

  const processed = new Set(
    state.processedEventIds
  );

  function publish(
    article: GMLeagueNewsArticle
  ): void {
    if (
      article.publishedDate <
        state.initializedDate ||
      article.publishedDate >
        universe.currentDate ||
      (
        article.relatedEventId !== null &&
        processed.has(article.relatedEventId)
      )
    ) {
      return;
    }

    state = publishLeagueNews(
      state,
      article,
      universe.currentDate
    );

    if (article.relatedEventId !== null) {
      processed.add(article.relatedEventId);
    }
  }

  for (const event of healthEvents) {
    publish(
      buildPlayerHealthNews(
        initialized,
        event
      )
    );
  }

  for (
    const career of
    initialized.playerCareerHistory?.players ?? []
  ) {
    for (const milestone of career.milestones) {
      const teamIds = career.organizations
        .filter(record =>
          record.joinedDate !== null &&
          record.joinedDate <= milestone.date &&
          (
            record.departedDate === null ||
            record.departedDate >= milestone.date
          )
        )
        .map(record => record.teamId);

      const article = buildCareerMilestoneNews(
        initialized,
        career.identity.playerId,
        milestone,
        teamIds
      );

      if (article) publish(article);
    }
  }

  return state === initialized.leagueNews
    ? initialized
    : {
        ...initialized,
        leagueNews: state,
      };
}
