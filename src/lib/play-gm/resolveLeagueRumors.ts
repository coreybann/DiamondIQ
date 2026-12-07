import type { GMUniverse } from "./universeTypes";

import type {
  GMLeagueRumor,
} from "./leagueNewsTypes";

import {
  initializeLeagueNews,
} from "./manageLeagueNews";

type Transaction =
  GMUniverse["transactions"][number];

function validateDate(date: string): void {
  const value = new Date(date);

  if (
    !Number.isFinite(value.getTime()) ||
    value.toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid rumor resolution date.");
  }
}

export function resolveLeagueRumor(
  universe: GMUniverse,
  rumor: GMLeagueRumor
): GMLeagueRumor {
  if (rumor.status !== "active") {
    return rumor;
  }

  const date = universe.currentDate;

  validateDate(date);
  validateDate(rumor.createdDate);
  validateDate(rumor.expirationDate);

  if (
    rumor.expirationDate < rumor.createdDate ||
    date < rumor.createdDate
  ) {
    throw new Error("Invalid rumor chronology.");
  }

  const player = universe.players.find(
    row => row.id === rumor.playerId
  );

  function resolve(
    status: "confirmed" | "denied" | "expired",
    resolutionDate: string
  ): GMLeagueRumor {
    return {
      ...rumor,
      status,
      updatedDate: date,
      resolvedDate: resolutionDate,
    };
  }

  const matchingTransactions =
    universe.transactions.filter(
      transaction =>
        transaction.date >= rumor.createdDate &&
        transaction.date <= date &&
        transaction.date <= rumor.expirationDate &&
        transaction.playerIds.includes(
          rumor.playerId
        )
    ).sort(
      (a, b) => a.date.localeCompare(b.date)
    );

  const destination = player?.organizationId ?? null;

  function involvesDestination(
    transaction: Transaction
  ): boolean {
    return destination !== null &&
      transaction.teamIds.includes(destination);
  }

  if (
    rumor.category === "trade-rumor" &&
    destination !== null &&
    destination !== rumor.currentTeamId
  ) {
    const trade = matchingTransactions.find(
      transaction =>
        transaction.type === "trade" &&
        rumor.currentTeamId !== null &&
        transaction.teamIds.includes(
          rumor.currentTeamId
        ) &&
        involvesDestination(transaction)
    );

    if (trade) {
      return resolve(
        rumor.interestedTeamIds.includes(destination)
          ? "confirmed"
          : "denied",
        trade.date
      );
    }
  }

  if (
    rumor.category === "free-agency-rumor" &&
    destination !== null
  ) {
    const signing = matchingTransactions.find(
      transaction =>
        transaction.type === "signing" &&
        involvesDestination(transaction)
    );

    if (signing) {
      return resolve(
        rumor.interestedTeamIds.includes(destination)
          ? "confirmed"
          : "denied",
        signing.date
      );
    }
  }

  if (date >= rumor.expirationDate) {
    return resolve(
      "expired",
      rumor.expirationDate
    );
  }

  if (
    !player ||
    (
      rumor.category === "trade-rumor" &&
      destination !== rumor.currentTeamId
    ) ||
    (
      rumor.category === "free-agency-rumor" &&
      (
        destination !== null ||
        player.rosterStatus !== "free-agent"
      )
    )
  ) {
    return resolve("expired", date);
  }

  return rumor;
}

export function resolveLeagueRumors(
  universe: GMUniverse
): GMUniverse {
  const initialized =
    initializeLeagueNews(universe);

  const state = initialized.leagueNews!;

  let changed = false;

  const rumors = state.rumors.map(rumor => {
    const resolved = resolveLeagueRumor(
      initialized,
      rumor
    );

    if (resolved !== rumor) {
      changed = true;
    }

    return resolved;
  });

  if (!changed) {
    return initialized;
  }

  return {
    ...initialized,
    leagueNews: {
      ...state,
      rumors,
    },
  };
}
