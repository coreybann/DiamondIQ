import type { GMUniverse } from "./universeTypes";

import type {
  GMLeagueNewsArticle,
  GMLeagueNewsCategory,
  GMLeagueNewsPriority,
} from "./leagueNewsTypes";

import {
  initializeLeagueNews,
  publishLeagueNews,
} from "./manageLeagueNews";

type Transaction =
  GMUniverse["transactions"][number];

export function classifyTransactionNews(
  transaction: Transaction
): GMLeagueNewsCategory {
  const description =
    transaction.description.toLowerCase();

  if (transaction.type === "trade") {
    return "trade";
  }

  if (transaction.type === "signing") {
    if (
      /contract extension|signed an extension|extended contract/.test(
        description
      )
    ) {
      return "contract-extension";
    }

    if (
      /international signing|international free agent|international amateur/.test(
        description
      )
    ) {
      return "international-signing";
    }

    if (
      /minor.league contract|minor.league deal|minor.league free agent/.test(
        description
      )
    ) {
      return "minor-league-signing";
    }

    return "free-agent-signing";
  }

  if (transaction.type === "release") {
    return "release";
  }

  if (/rule 5|rule five|rule-five/.test(description)) {
    return "rule-five";
  }

  if (/waiver/.test(description)) {
    return "waiver";
  }

  if (
    /promoted|recalled|called up|contract selected|selected the contract/.test(
      description
    )
  ) {
    return "promotion";
  }

  return "roster-move";
}

export function getTransactionNewsPriority(
  transaction: Transaction,
  category: GMLeagueNewsCategory
): GMLeagueNewsPriority {
  if (category === "trade") {
    return transaction.playerIds.length >= 4
      ? "breaking"
      : "major";
  }

  if (
    category === "contract-extension" ||
    category === "free-agent-signing"
  ) {
    return "major";
  }

  if (
    category === "release" ||
    category === "promotion" ||
    category === "international-signing" ||
    category === "rule-five"
  ) {
    return "notable";
  }

  return "routine";
}

function joinNames(names: string[]): string {
  if (names.length === 0) return "";

  if (names.length === 1) {
    return names[0];
  }

  if (names.length === 2) {
    return names.join(" and ");
  }

  return names.slice(0, -1).join(", ") +
    " and " + names[names.length - 1];
}

export function buildTransactionNewsArticle(
  universe: GMUniverse,
  transaction: Transaction
): GMLeagueNewsArticle {
  if (
    !transaction.id.trim() ||
    !transaction.description.trim()
  ) {
    throw new Error("Invalid news transaction.");
  }

  const teamIds = [
    ...new Set(transaction.teamIds),
  ];

  const playerIds = [
    ...new Set(transaction.playerIds),
  ];

  const teamNames = teamIds.map(
    id =>
      universe.teams.find(
        team => team.id === id
      )?.name ?? "Team " + id
  );

  const playerNames = playerIds.map(
    id =>
      universe.players.find(
        player => player.id === id
      )?.name ??
      universe.playerCareerHistory?.players.find(
        career =>
          career.identity.playerId === id
      )?.identity.name ??
      "Player " + id
  );

  const teams =
    joinNames(teamNames) || "MLB organizations";

  const players =
    joinNames(playerNames) || "player";

  const category = classifyTransactionNews(
    transaction
  );

  let headline: string;

  switch (category) {
    case "trade":
      headline = teams + " complete trade";
      break;

    case "contract-extension":
      headline = "Contract extension: " + players;
      break;

    case "free-agent-signing":
      headline = "Signing: " + players;
      break;

    case "minor-league-signing":
      headline = "Minor league signing: " + players;
      break;

    case "international-signing":
      headline = "International signing: " + players;
      break;

    case "release":
      headline = "Player release: " + players;
      break;

    case "promotion":
      headline = "Roster promotion: " + players;
      break;

    case "waiver":
      headline = "Waiver update: " + players;
      break;

    case "rule-five":
      headline = "Rule 5 roster update: " + players;
      break;

    default:
      headline = "Roster move: " + players;
  }

  return {
    id: "news:transaction:" + transaction.id,
    season: universe.season,
    publishedDate: transaction.date,
    category,
    priority: getTransactionNewsPriority(
      transaction,
      category
    ),
    source: "official",
    headline,
    summary: transaction.description,
    teamIds,
    playerIds,
    relatedEventId:
      "transaction:" + transaction.id,
  };
}

export function generateTransactionNews(
  universe: GMUniverse
): GMUniverse {
  const initialized =
    initializeLeagueNews(universe);

  let state = initialized.leagueNews!;

  const processed = new Set(
    state.processedEventIds
  );

  for (const transaction of universe.transactions) {
    const eventId =
      "transaction:" + transaction.id;

    if (
      processed.has(eventId) ||
      transaction.date > universe.currentDate ||
      transaction.date < state.initializedDate
    ) {
      continue;
    }

    const article = buildTransactionNewsArticle(
      initialized,
      transaction
    );

    state = publishLeagueNews(
      state,
      article,
      universe.currentDate
    );

    processed.add(eventId);
  }

  if (state === initialized.leagueNews) {
    return initialized;
  }

  return {
    ...initialized,
    leagueNews: state,
  };
}
