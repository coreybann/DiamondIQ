import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMInjuredListType,
  GMInjuredListRecord,
} from "./playerHealthTypes";

import {
  getActivePlayerInjury,
} from "./recordPlayerInjury";

const minimumDays: Record<GMInjuredListType, number> = {
  "7-day": 7,
  "10-day": 10,
  "15-day": 15,
  "60-day": 60,
};

export function evaluateInjuredListEligibility(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  listType: GMInjuredListType
): {
  eligible: boolean;
  reason: string | null;
} {
  function reject(reason: string) {
    return { eligible: false, reason };
  }

  if (!Object.hasOwn(minimumDays, listType)) {
    return reject("Invalid injured list type.");
  }

  const player = universe.players.find(
    row => row.id === playerId
  );

  const team = universe.teams.find(
    row => row.id === teamId
  );

  if (
    !player ||
    !team ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    return reject("Invalid player ownership.");
  }

  if (
    player.rosterStatus !== "injured" ||
    !player.onFortyMan
  ) {
    return reject("Player is not an eligible injured 40-man player.");
  }

  if (
    universe.dfaRecords?.some(record =>
      record.playerId === playerId &&
      record.resolvedDate === null
    )
  ) {
    return reject("Player has an unresolved DFA.");
  }

  const injury = getActivePlayerInjury(
    universe, playerId
  );

  if (!injury) {
    return reject("No documented active injury.");
  }

  if (
    universe.playerHealth?.injuredListRecords.some(
      record =>
        record.playerId === playerId &&
        record.status === "active"
    )
  ) {
    return reject("Player is already on the injured list.");
  }

  const pitcher = ["P", "SP", "RP", "CP"]
    .includes(player.position.toUpperCase());

  if (
    listType === "7-day" &&
    injury.category !== "concussion"
  ) {
    return reject("Seven-day IL requires a concussion.");
  }

  if (listType === "10-day" && pitcher) {
    return reject("Pitchers require the 15-day IL.");
  }

  if (listType === "15-day" && !pitcher) {
    return reject("Position players use the 10-day IL.");
  }

  if (listType === "60-day") {
    const fortyManCount = universe.players.filter(
      row =>
        row.organizationId === teamId &&
        row.onFortyMan
    ).length;

    if (fortyManCount < 40) {
      return reject(
        "60-day IL placement requires a full 40-man roster."
      );
    }
  }

  const date = new Date(
    universe.currentDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== universe.currentDate ||
    universe.currentDate < injury.injuryDate
  ) {
    return reject("Invalid injured list placement date.");
  }

  return { eligible: true, reason: null };
}

export function placePlayerOnInjuredList(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  listType: GMInjuredListType
): GMUniverse {
  const eligibility = evaluateInjuredListEligibility(
    universe, teamId, playerId, listType
  );

  if (!eligibility.eligible) {
    throw new Error(
      eligibility.reason ?? "Ineligible IL placement."
    );
  }

  const injury = getActivePlayerInjury(
    universe, playerId
  )!;

  const health = universe.playerHealth!;

  const earliest = new Date(
    universe.currentDate + "T00:00:00Z"
  );

  earliest.setUTCDate(
    earliest.getUTCDate() + minimumDays[listType]
  );

  const record: GMInjuredListRecord = {
    id: "il-" + injury.id + "-" + listType,
    playerId,
    teamId,
    injuryId: injury.id,
    listType,
    placementDate: universe.currentDate,
    earliestReinstatementDate:
      earliest.toISOString().slice(0, 10),
    reinstatementDate: null,
    status: "active",
  };

  return {
    ...universe,
    players: universe.players.map(player =>
      player.id === playerId
        ? {
            ...player,
            onActiveRoster: false,
            onFortyMan:
              listType === "60-day"
                ? false
                : player.onFortyMan,
          }
        : player
    ),
    playerHealth: {
      ...health,
      injuredListRecords: [
        ...health.injuredListRecords,
        record,
      ],
    },
    transactions: [
      ...universe.transactions,
      {
        id: record.id,
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [playerId],
        description:
          "Placed player on the " + listType +
          " injured list.",
      },
    ],
  };
}
