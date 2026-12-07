export const GM_LEAGUE_NEWS_CATEGORIES = [
  "trade",
  "free-agent-signing",
  "minor-league-signing",
  "contract-extension",
  "release",
  "waiver",
  "roster-move",
  "promotion",
  "injury",
  "recovery",
  "mlb-debut",
  "retirement",
  "milestone",
  "award",
  "all-star",
  "draft",
  "international-signing",
  "rule-five",
  "postseason",
  "championship",
  "trade-rumor",
  "free-agency-rumor",
] as const;

export type GMLeagueNewsCategory =
  typeof GM_LEAGUE_NEWS_CATEGORIES[number];

export const GM_LEAGUE_NEWS_PRIORITIES = [
  "routine",
  "notable",
  "major",
  "breaking",
] as const;

export type GMLeagueNewsPriority =
  typeof GM_LEAGUE_NEWS_PRIORITIES[number];

export type GMLeagueNewsSource =
  | "official"
  | "reported"
  | "rumor";

export type GMLeagueNewsArticle = {
  id: string;
  season: number;
  publishedDate: string;
  category: GMLeagueNewsCategory;
  priority: GMLeagueNewsPriority;
  source: GMLeagueNewsSource;
  headline: string;
  summary: string;
  teamIds: number[];
  playerIds: number[];
  relatedEventId: string | null;
};

export const GM_LEAGUE_RUMOR_STATUSES = [
  "active",
  "confirmed",
  "denied",
  "expired",
] as const;

export type GMLeagueRumorStatus =
  typeof GM_LEAGUE_RUMOR_STATUSES[number];

export type GMLeagueRumor = {
  id: string;
  season: number;
  createdDate: string;
  updatedDate: string;
  expirationDate: string;
  category:
    | "trade-rumor"
    | "free-agency-rumor";
  status: GMLeagueRumorStatus;
  playerId: number;
  currentTeamId: number | null;
  interestedTeamIds: number[];
  credibility: number;
  relatedEventId: string | null;
  resolvedDate: string | null;
};

export type GMLeagueNewsState = {
  modelVersion: 1;
  initializedDate: string;
  lastProcessedDate: string | null;
  articles: GMLeagueNewsArticle[];
  rumors: GMLeagueRumor[];
  processedEventIds: string[];
  readArticleIds: string[];
};

export function createLeagueNewsState(
  initializedDate: string
): GMLeagueNewsState {
  const date = new Date(initializedDate);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !==
      initializedDate
  ) {
    throw new Error("Invalid news initialization date.");
  }

  return {
    modelVersion: 1,
    initializedDate,
    lastProcessedDate: null,
    articles: [],
    rumors: [],
    processedEventIds: [],
    readArticleIds: [],
  };
}
