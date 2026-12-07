import type {
  GMUniverse,
} from "./universeTypes";

import {
  getActivePlayerInjury,
} from "./recordPlayerInjury";

export function recoverInjuredPlayer(
  universe: GMUniverse,
  playerId: number
): GMUniverse {
  const health = universe.playerHealth;

  const injury = getActivePlayerInjury(
    universe, playerId
  );

  const player = universe.players.find(
    row => row.id === playerId
  );

  if (!health || !injury || !player) {
    throw new Error("No active injury to recover.");
  }

  if (player.rosterStatus !== "injured") {
    throw new Error("Inconsistent injured player status.");
  }

  if (
    universe.currentDate <
    injury.estimatedRecoveryDate
  ) {
    throw new Error("Player has not completed recovery.");
  }

  const activeIL = health.injuredListRecords.find(
    row =>
      row.playerId === playerId &&
      row.status === "active"
  );

  return {
    ...universe,
    players: universe.players.map(row =>
      row.id === playerId && !activeIL
        ? {
            ...row,
            rosterStatus: row.onActiveRoster
              ? "active" as const
              : row.onFortyMan
                ? "40-man" as const
                : "minor-league" as const,
          }
        : row
    ),
    playerHealth: {
      ...health,
      injuries: health.injuries.map(row =>
        row.id === injury.id
          ? {
              ...row,
              status: "recovered" as const,
              actualRecoveryDate: universe.currentDate,
            }
          : row
      ),
    },
  };
}

export function evaluateInjuredListReinstatement(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  activeRosterLimit = 26
): {
  eligible: boolean;
  reason: string | null;
} {
  function reject(reason: string) {
    return { eligible: false, reason };
  }

  if (![26, 28].includes(activeRosterLimit)) {
    return reject("Invalid active roster limit.");
  }

  const health = universe.playerHealth;

  const player = universe.players.find(
    row => row.id === playerId
  );

  const team = universe.teams.find(
    row => row.id === teamId
  );

  if (
    !health ||
    !player ||
    !team ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    return reject("Invalid player ownership.");
  }

  const record = health.injuredListRecords.find(
    row =>
      row.playerId === playerId &&
      row.teamId === teamId &&
      row.status === "active"
  );

  if (!record) {
    return reject("No active injured list record.");
  }

  if (
    player.rosterStatus !== "injured" ||
    player.onActiveRoster ||
    player.onFortyMan !==
      (record.listType !== "60-day")
  ) {
    return reject("Inconsistent injured list roster status.");
  }

  const injury = health.injuries.find(
    row => row.id === record.injuryId
  );

  if (
    !injury ||
    injury.playerId !== playerId ||
    injury.status !== "recovered" ||
    !injury.actualRecoveryDate ||
    injury.actualRecoveryDate > universe.currentDate ||
    getActivePlayerInjury(universe, playerId)
  ) {
    return reject("Player has not medically recovered.");
  }

  if (
    universe.currentDate <
    record.earliestReinstatementDate
  ) {
    return reject("Minimum injured list period has not elapsed.");
  }

  if (
    universe.dfaRecords?.some(row =>
      row.playerId === playerId &&
      row.resolvedDate === null
    )
  ) {
    return reject("Player has an unresolved DFA.");
  }

  const roster = universe.players.filter(
    row => row.organizationId === teamId
  );

  const activeCount = roster.filter(
    row => row.onActiveRoster
  ).length;

  if (activeCount >= activeRosterLimit) {
    return reject("Active roster is full.");
  }

  const fortyManCount = roster.filter(
    row => row.onFortyMan
  ).length;

  if (
    fortyManCount > 40 ||
    (!player.onFortyMan && fortyManCount >= 40)
  ) {
    return reject("Insufficient 40-man roster space.");
  }

  function isPitcher(position: string) {
    return ["P", "SP", "RP", "CP"]
      .includes(position.toUpperCase());
  }

  const pitcherLimit =
    activeRosterLimit === 28 ? 14 : 13;

  if (
    isPitcher(player.position) &&
    roster.filter(row =>
      row.onActiveRoster &&
      isPitcher(row.position)
    ).length >= pitcherLimit
  ) {
    return reject("Active pitcher limit reached.");
  }

  return { eligible: true, reason: null };
}

export function reinstateInjuredListPlayer(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  activeRosterLimit = 26
): GMUniverse {
  const eligibility =
    evaluateInjuredListReinstatement(
      universe,
      teamId,
      playerId,
      activeRosterLimit
    );

  if (!eligibility.eligible) {
    throw new Error(
      eligibility.reason ?? "Reinstatement rejected."
    );
  }

  const health = universe.playerHealth!;

  const record = health.injuredListRecords.find(
    row =>
      row.playerId === playerId &&
      row.status === "active"
  )!;

  return {
    ...universe,
    players: universe.players.map(row =>
      row.id === playerId
        ? {
            ...row,
            rosterStatus: "active" as const,
            onActiveRoster: true,
            onFortyMan: true,
          }
        : row
    ),
    playerHealth: {
      ...health,
      injuredListRecords:
        health.injuredListRecords.map(row =>
          row.id === record.id
            ? {
                ...row,
                status: "reinstated" as const,
                reinstatementDate: universe.currentDate,
              }
            : row
        ),
    },
    transactions: [
      ...universe.transactions,
      {
        id: record.id + "-reinstated",
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [playerId],
        description:
          "Reinstated player from the " +
          record.listType + " injured list.",
      },
    ],
  };
}
