import type { GMUniverse } from "./universeTypes";

import type {
  GMLeagueNewsArticle,
} from "./leagueNewsTypes";

import type {
  GMAwardResult,
  GMAllStarState,
} from "./awardsTypes";

import {
  initializeLeagueNews,
  publishLeagueNews,
} from "./manageLeagueNews";

export type GMCompetitiveNewsEvent = {
  id: string;
  season: number;
  date: string;
  category: "draft" | "postseason" | "championship";
  headline: string;
  summary: string;
  teamIds: number[];
  playerIds: number[];
};

const awardLabels: Record<string, string> = {
  "mvp": "Most Valuable Player",
  "cy-young": "Cy Young Award",
  "rookie-of-the-year": "Rookie of the Year",
  "silver-slugger": "Silver Slugger",
  "gold-glove": "Gold Glove",
};

export function buildAwardNews(
  award: GMAwardResult
): GMLeagueNewsArticle {
  const label =
    awardLabels[award.awardType] ??
    award.awardType;

  const position = award.position
    ? " (" + award.position + ")"
    : "";

  return {
    id: "news:award:" + award.id,
    season: award.season,
    publishedDate: award.announcedDate,
    category: "award",
    priority:
      award.awardType === "mvp" ||
      award.awardType === "cy-young"
        ? "breaking"
        : "major",
    source: "official",
    headline:
      award.winnerPlayerName +
      " wins " + award.league +
      " " + label + position,
    summary:
      award.winnerPlayerName +
      " has been named the " +
      award.season + " " +
      award.league + " " +
      label + " winner" +
      position + ".",
    teamIds: [award.winnerTeamId],
    playerIds: [award.winnerPlayerId],
    relatedEventId: "award:" + award.id,
  };
}

export function buildAllStarNews(
  state: GMAllStarState
): GMLeagueNewsArticle[] {
  const articles: GMLeagueNewsArticle[] = [];

  if (
    state.status === "rosters-finalized" ||
    state.status === "completed"
  ) {
    for (const league of ["AL", "NL"] as const) {
      const selections = state.selections.filter(
        row =>
          row.league === league &&
          row.status === "selected"
      );

      if (!selections.length) continue;

      const date = selections
        .map(row => row.selectionDate)
        .sort()
        .at(-1)!;

      const name = league === "AL"
        ? "American League"
        : "National League";

      const eventId =
        "all-star-roster:" +
        state.season + ":" + league;

      articles.push({
        id: "news:" + eventId,
        season: state.season,
        publishedDate: date,
        category: "all-star",
        priority: "major",
        source: "official",
        headline:
          name + " All-Star roster announced",
        summary:
          selections.length +
          " players selected to represent the " +
          name + " in the " +
          state.season + " All-Star Game.",
        teamIds: [...new Set(
          selections.map(row => row.teamId)
        )],
        playerIds: [...new Set(
          selections.map(row => row.playerId)
        )],
        relatedEventId: eventId,
      });
    }
  }

  if (
    state.status === "completed" &&
    state.result
  ) {
    const result = state.result;

    const winner =
      result.winningLeague === "AL"
        ? "American League"
        : "National League";

    const mvp = state.selections.find(
      row => row.playerId === result.mvpPlayerId
    );

    const eventId =
      "all-star-result:" + result.gameId;

    articles.push({
      id: "news:" + eventId,
      season: state.season,
      publishedDate: result.date,
      category: "all-star",
      priority: "major",
      source: "official",
      headline:
        winner + " wins All-Star Game",
      summary:
        "Final score: AL " +
        result.americanLeagueRuns +
        ", NL " +
        result.nationalLeagueRuns +
        "." +
        (
          mvp
            ? " " + mvp.playerName +
              " earns All-Star Game MVP honors."
            : ""
        ),
      teamIds: result.hostTeamId === null
        ? []
        : [result.hostTeamId],
      playerIds: result.mvpPlayerId === null
        ? []
        : [result.mvpPlayerId],
      relatedEventId: eventId,
    });
  }

  return articles;
}

export function buildCompetitiveEventNews(
  event: GMCompetitiveNewsEvent
): GMLeagueNewsArticle {
  if (
    !event.id.trim() ||
    !event.headline.trim() ||
    !event.summary.trim() ||
    ![
      "draft",
      "postseason",
      "championship",
    ].includes(event.category)
  ) {
    throw new Error("Invalid competitive news event.");
  }

  const eventId =
    "competition:" + event.category +
    ":" + event.id;

  return {
    id: "news:" + eventId,
    season: event.season,
    publishedDate: event.date,
    category: event.category,
    priority:
      event.category === "championship"
        ? "breaking"
        : event.category === "postseason"
          ? "major"
          : "notable",
    source: "official",
    headline: event.headline,
    summary: event.summary,
    teamIds: [...new Set(event.teamIds)],
    playerIds: [...new Set(event.playerIds)],
    relatedEventId: eventId,
  };
}

export function generateLeagueEventNews(
  universe: GMUniverse,
  competitiveEvents:
    readonly GMCompetitiveNewsEvent[] = []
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

  const awardsSeasons = [
    ...(universe.awardsHistory?.seasons ?? []),
    ...(universe.awards ? [universe.awards] : []),
  ];

  for (const season of awardsSeasons) {
    for (const award of season.results) {
      publish(buildAwardNews(award));
    }

    for (
      const article of
      buildAllStarNews(season.allStar)
    ) {
      publish(article);
    }
  }

  for (const event of competitiveEvents) {
    publish(buildCompetitiveEventNews(event));
  }

  return state === initialized.leagueNews
    ? initialized
    : {
        ...initialized,
        leagueNews: state,
      };
}
