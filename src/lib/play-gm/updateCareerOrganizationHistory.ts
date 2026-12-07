import type {
  GMUniverse,
} from "./universeTypes";

import {
  initializePlayerCareerHistory,
} from "./initializePlayerCareerHistory";

export function updateCareerOrganizationHistory(
  universe: GMUniverse
): GMUniverse {
  const initialized =
    initializePlayerCareerHistory(universe);

  const updated = structuredClone(initialized);
  const history = updated.playerCareerHistory!;

  const players = new Map(
    updated.players.map(player => [
      player.id,
      player,
    ])
  );

  const careers = new Map(
    history.players.map(record => [
      record.identity.playerId,
      record,
    ])
  );

  const knownTeams = new Set(
    updated.teams.map(team => team.id)
  );

  const transactionIds = new Set<string>();

  let changed = false;

  for (const transaction of updated.transactions) {
    if (
      !transaction.id ||
      transactionIds.has(transaction.id)
    ) {
      throw new Error(
        "Invalid or duplicate career transaction ID."
      );
    }

    transactionIds.add(transaction.id);

    if (transaction.date > updated.currentDate) {
      throw new Error(
        "Future career transaction."
      );
    }

    if (
      transaction.teamIds.some(
        teamId => !knownTeams.has(teamId)
      )
    ) {
      throw new Error(
        "Unknown career transaction organization."
      );
    }

    for (const playerId of new Set(
      transaction.playerIds
    )) {
      const career = careers.get(playerId);

      if (!career) continue;

      const record = {
        transactionId: transaction.id,
        date: transaction.date,
        type: transaction.type,
        teamIds: [...transaction.teamIds],
        description: transaction.description,
      };

      const existing = career.transactions.find(
        item =>
          item.transactionId === transaction.id
      );

      if (existing) {
        if (
          JSON.stringify(existing) !==
          JSON.stringify(record)
        ) {
          throw new Error(
            "Conflicting career transaction record."
          );
        }

        continue;
      }

      career.transactions.push(record);

      career.transactions.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.transactionId.localeCompare(
            b.transactionId
          )
      );

      career.lastUpdatedDate =
        updated.currentDate;

      changed = true;
    }
  }

  for (const career of history.players) {
    if (career.status === "retired") continue;

    const player = players.get(
      career.identity.playerId
    );

    if (!player) continue;

    const openTenures = career.organizations.filter(
      item => item.departedDate === null
    );

    if (openTenures.length > 1) {
      throw new Error(
        "Multiple active career organization tenures."
      );
    }

    const current = openTenures[0];

    if (
      (current?.teamId ?? null) ===
      player.organizationId
    ) {
      continue;
    }

    const changeDate = updated.currentDate;

    if (current) {
      if (
        current.joinedDate !== null &&
        current.joinedDate > changeDate
      ) {
        throw new Error(
          "Invalid career organization departure."
        );
      }

      current.departedDate = changeDate;
    }

    if (player.organizationId !== null) {
      career.organizations.push({
        teamId: player.organizationId,
        joinedDate: changeDate,
        departedDate: null,
        source: "simulated",
      });
    }

    career.lastUpdatedDate = updated.currentDate;

    changed = true;
  }

  if (!changed) return initialized;

  history.lastUpdatedDate = updated.currentDate;

  return updated;
}
