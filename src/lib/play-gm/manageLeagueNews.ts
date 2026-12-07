import type { GMUniverse } from "./universeTypes";

import {
  createLeagueNewsState,
  GM_LEAGUE_NEWS_CATEGORIES,
  GM_LEAGUE_NEWS_PRIORITIES,
  type GMLeagueNewsState,
  type GMLeagueNewsArticle,
  type GMLeagueNewsCategory,
  type GMLeagueNewsPriority,
  type GMLeagueNewsSource,
} from "./leagueNewsTypes";

function validateDate(value: string): void {
  const date = new Date(value);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Invalid news date.");
  }
}

function validateIds(ids: number[]): void {
  if (
    ids.some(
      id => !Number.isSafeInteger(id) || id <= 0
    ) ||
    new Set(ids).size !== ids.length
  ) {
    throw new Error("Invalid news associations.");
  }
}

export function initializeLeagueNews(
  universe: GMUniverse
): GMUniverse {
  if (universe.leagueNews) {
    if (universe.leagueNews.modelVersion !== 1) {
      throw new Error("Unsupported league news version.");
    }

    return universe;
  }

  return {
    ...universe,
    leagueNews: createLeagueNewsState(
      universe.currentDate
    ),
  };
}

export function validateLeagueNewsArticle(
  article: GMLeagueNewsArticle,
  currentDate: string
): void {
  validateDate(currentDate);
  validateDate(article.publishedDate);

  if (
    !article.id.trim() ||
    !article.headline.trim() ||
    !article.summary.trim() ||
    !Number.isSafeInteger(article.season) ||
    article.season <= 0
  ) {
    throw new Error("Invalid news article.");
  }

  if (article.publishedDate > currentDate) {
    throw new Error("Future news cannot be published.");
  }

  if (
    !GM_LEAGUE_NEWS_CATEGORIES.includes(
      article.category
    ) ||
    !GM_LEAGUE_NEWS_PRIORITIES.includes(
      article.priority
    ) ||
    !["official", "reported", "rumor"].includes(
      article.source
    )
  ) {
    throw new Error("Invalid news classification.");
  }

  const rumorCategory =
    article.category === "trade-rumor" ||
    article.category === "free-agency-rumor";

  if (
    rumorCategory !== (article.source === "rumor")
  ) {
    throw new Error("Invalid rumor classification.");
  }

  if (
    article.relatedEventId !== null &&
    !article.relatedEventId.trim()
  ) {
    throw new Error("Invalid related event identifier.");
  }

  validateIds(article.teamIds);
  validateIds(article.playerIds);
}

export function publishLeagueNews(
  state: GMLeagueNewsState,
  article: GMLeagueNewsArticle,
  currentDate: string
): GMLeagueNewsState {
  if (state.modelVersion !== 1) {
    throw new Error("Unsupported league news version.");
  }

  validateLeagueNewsArticle(
    article,
    currentDate
  );

  const existing = state.articles.find(
    row => row.id === article.id
  );

  if (existing) {
    if (
      JSON.stringify(existing) !==
      JSON.stringify(article)
    ) {
      throw new Error(
        "Published news cannot be overwritten."
      );
    }

    return state;
  }

  if (
    article.relatedEventId !== null &&
    state.processedEventIds.includes(
      article.relatedEventId
    )
  ) {
    return state;
  }

  const articles = [
    ...state.articles,
    structuredClone(article),
  ].sort(
    (a, b) =>
      b.publishedDate.localeCompare(
        a.publishedDate
      ) ||
      GM_LEAGUE_NEWS_PRIORITIES.indexOf(
        b.priority
      ) -
      GM_LEAGUE_NEWS_PRIORITIES.indexOf(
        a.priority
      ) ||
      a.id.localeCompare(b.id)
  );

  return {
    ...state,
    articles,
    processedEventIds:
      article.relatedEventId === null
        ? [...state.processedEventIds]
        : [
            ...state.processedEventIds,
            article.relatedEventId,
          ],
  };
}

export type GMLeagueNewsFilter = {
  season?: number;
  teamId?: number;
  playerId?: number;
  category?: GMLeagueNewsCategory;
  priority?: GMLeagueNewsPriority;
  source?: GMLeagueNewsSource;
  unreadOnly?: boolean;
  search?: string;
  limit?: number;
};

export function getLeagueNewsArticles(
  state: GMLeagueNewsState,
  filter: GMLeagueNewsFilter = {}
): GMLeagueNewsArticle[] {
  if (
    filter.limit !== undefined &&
    (
      !Number.isSafeInteger(filter.limit) ||
      filter.limit < 0
    )
  ) {
    throw new Error("Invalid news result limit.");
  }

  const readIds = new Set(
    state.readArticleIds
  );

  const search =
    filter.search?.trim().toLowerCase() ?? "";

  const articles = state.articles.filter(
    article =>
      (
        filter.season === undefined ||
        article.season === filter.season
      ) &&
      (
        filter.teamId === undefined ||
        article.teamIds.includes(filter.teamId)
      ) &&
      (
        filter.playerId === undefined ||
        article.playerIds.includes(filter.playerId)
      ) &&
      (
        filter.category === undefined ||
        article.category === filter.category
      ) &&
      (
        filter.priority === undefined ||
        article.priority === filter.priority
      ) &&
      (
        filter.source === undefined ||
        article.source === filter.source
      ) &&
      (
        !filter.unreadOnly ||
        !readIds.has(article.id)
      ) &&
      (
        !search ||
        (
          article.headline + " " +
          article.summary
        ).toLowerCase().includes(search)
      )
  );

  return structuredClone(
    filter.limit === undefined
      ? articles
      : articles.slice(0, filter.limit)
  );
}

export function markLeagueNewsArticleRead(
  state: GMLeagueNewsState,
  articleId: string
): GMLeagueNewsState {
  if (
    !state.articles.some(
      article => article.id === articleId
    )
  ) {
    throw new Error("Unknown news article.");
  }

  if (state.readArticleIds.includes(articleId)) {
    return state;
  }

  return {
    ...state,
    readArticleIds: [
      ...state.readArticleIds,
      articleId,
    ],
  };
}

export function markAllLeagueNewsRead(
  state: GMLeagueNewsState
): GMLeagueNewsState {
  return {
    ...state,
    readArticleIds: [
      ...new Set([
        ...state.readArticleIds,
        ...state.articles.map(
          article => article.id
        ),
      ]),
    ],
  };
}

export function countUnreadLeagueNews(
  state: GMLeagueNewsState
): number {
  const readIds = new Set(
    state.readArticleIds
  );

  return state.articles.filter(
    article => !readIds.has(article.id)
  ).length;
}
