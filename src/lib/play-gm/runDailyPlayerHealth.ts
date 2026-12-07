import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMInjuredListType,
} from "./playerHealthTypes";

import {
  initializePlayerHealth,
  createPlayerFatigue,
} from "./initializePlayerHealth";

import {
  recoverPlayerFatigue,
} from "./recoverPlayerFatigue";

import {
  recoverInjuredPlayer,
  evaluateInjuredListReinstatement,
  reinstateInjuredListPlayer,
} from "./recoverInjuredPlayer";

import {
  evaluateInjuredListEligibility,
  placePlayerOnInjuredList,
} from "./placePlayerOnInjuredList";

import {
  getActivePlayerInjury,
} from "./recordPlayerInjury";

export type GMDailyHealthSummary = {
  date: string;
  fatigueRecordsProcessed: number;
  medicalRecoveries: number;
  aiInjuredListPlacements: number;
  aiReinstatements: number;
  aiReinstatementsBlocked: number;
};

export type GMDailyHealthResult = {
  universe: GMUniverse;
  summary: GMDailyHealthSummary;
};

export function runDailyPlayerHealth(
  universe: GMUniverse,
  humanTeamId: number,
  activeRosterLimit = 26
): GMDailyHealthResult {
  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Invalid human organization.");
  }

  if (![26, 28].includes(activeRosterLimit)) {
    throw new Error("Invalid active roster limit.");
  }

  const date = new Date(
    universe.currentDate + "T00:00:00Z"
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !==
      universe.currentDate
  ) {
    throw new Error("Invalid daily health date.");
  }

  const summary: GMDailyHealthSummary = {
    date: universe.currentDate,
    fatigueRecordsProcessed: 0,
    medicalRecoveries: 0,
    aiInjuredListPlacements: 0,
    aiReinstatements: 0,
    aiReinstatementsBlocked: 0,
  };

  let current = initializePlayerHealth(universe);

  const health = current.playerHealth!;

  if (
    health.lastProcessedDate &&
    health.lastProcessedDate > current.currentDate
  ) {
    throw new Error("Daily health processing out of order.");
  }

  if (
    health.lastProcessedDate === current.currentDate
  ) {
    return { universe: current, summary };
  }

  const fatigueByPlayer = new Map(
    health.fatigue.map(
      row => [row.playerId, row]
    )
  );

  if (
    fatigueByPlayer.size !== health.fatigue.length
  ) {
    throw new Error("Duplicate player fatigue records.");
  }

  for (const player of current.players) {
    const fatigue =
      fatigueByPlayer.get(player.id) ??
      createPlayerFatigue(player.id);

    const recovered = recoverPlayerFatigue(
      fatigue,
      {
        position: player.position,
        age: player.age,
      },
      current.currentDate
    );

    fatigueByPlayer.set(player.id, recovered);

    summary.fatigueRecordsProcessed++;
  }

  current = {
    ...current,
    playerHealth: {
      ...health,
      fatigue: [...fatigueByPlayer.values()],
    },
  };

  const recoverable =
    current.playerHealth!.injuries.filter(
      injury =>
        injury.status !== "recovered" &&
        injury.estimatedRecoveryDate <=
          current.currentDate
    );

  for (const injury of recoverable) {
    current = recoverInjuredPlayer(
      current,
      injury.playerId
    );

    summary.medicalRecoveries++;
  }

  for (const player of current.players) {
    const teamId = player.organizationId;

    if (
      teamId === null ||
      teamId === humanTeamId ||
      player.rosterStatus !== "injured" ||
      !player.onActiveRoster ||
      !player.onFortyMan
    ) {
      continue;
    }

    const injury = getActivePlayerInjury(
      current, player.id
    );

    if (!injury) continue;

    const remainingDays = Math.ceil(
      (
        new Date(
          injury.estimatedRecoveryDate +
          "T00:00:00Z"
        ).getTime() - date.getTime()
      ) / 86400000
    );

    const pitcher = ["P", "SP", "RP", "CP"]
      .includes(player.position.toUpperCase());

    const standardList: GMInjuredListType =
      injury.category === "concussion"
        ? "7-day"
        : pitcher ? "15-day" : "10-day";

    const minimum =
      standardList === "7-day" ? 7 :
      standardList === "15-day" ? 15 : 10;

    if (remainingDays < minimum) {
      continue;
    }

    let listType: GMInjuredListType = standardList;

    if (
      remainingDays >= 60 &&
      evaluateInjuredListEligibility(
        current,
        teamId,
        player.id,
        "60-day"
      ).eligible
    ) {
      listType = "60-day";
    }

    if (
      evaluateInjuredListEligibility(
        current,
        teamId,
        player.id,
        listType
      ).eligible
    ) {
      current = placePlayerOnInjuredList(
        current,
        teamId,
        player.id,
        listType
      );

      summary.aiInjuredListPlacements++;
    }
  }

  const activeRecords =
    current.playerHealth!.injuredListRecords.filter(
      record =>
        record.status === "active" &&
        record.teamId !== humanTeamId
    );

  for (const record of activeRecords) {
    const injury =
      current.playerHealth!.injuries.find(
        row => row.id === record.injuryId
      );

    if (
      !injury ||
      injury.status !== "recovered" ||
      record.earliestReinstatementDate >
        current.currentDate
    ) {
      continue;
    }

    const eligibility =
      evaluateInjuredListReinstatement(
        current,
        record.teamId,
        record.playerId,
        activeRosterLimit
      );

    if (!eligibility.eligible) {
      summary.aiReinstatementsBlocked++;
      continue;
    }

    current = reinstateInjuredListPlayer(
      current,
      record.teamId,
      record.playerId,
      activeRosterLimit
    );

    summary.aiReinstatements++;
  }

  return {
    universe: {
      ...current,
      playerHealth: {
        ...current.playerHealth!,
        lastProcessedDate: current.currentDate,
      },
    },
    summary,
  };
}
