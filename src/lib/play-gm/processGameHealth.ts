import type {
  GMUniverse,
} from "./universeTypes";

import {
  initializePlayerHealth,
  createPlayerFatigue,
} from "./initializePlayerHealth";

import {
  accumulatePitcherFatigue,
} from "./accumulatePitcherFatigue";

import {
  accumulatePositionPlayerFatigue,
} from "./accumulatePositionPlayerFatigue";

import {
  generatePlayerInjury,
} from "./generatePlayerInjury";

import {
  recordPlayerInjury,
} from "./recordPlayerInjury";

import {
  createSimulationRandom,
} from "./simulationRandom";

export type GMGameHealthResult = {
  universe: GMUniverse;
  playersProcessed: number;
  injuriesCreated: number;
};

export function processGameHealth(
  universe: GMUniverse,
  gameId: string,
  franchiseSeed: string
): GMGameHealthResult {
  if (!franchiseSeed.trim()) {
    throw new Error("Missing franchise seed.");
  }

  const simulation = universe.gameSimulation;

  const game = simulation?.games.find(
    row => row.id === gameId
  );

  const box = simulation?.boxScores?.find(
    row => row.gameId === gameId
  );

  if (
    !game ||
    game.status !== "completed" ||
    !game.result ||
    !box
  ) {
    throw new Error("Completed game and box score required.");
  }

  if (
    universe.playerHealth?.processedGameIds
      ?.includes(gameId)
  ) {
    return {
      universe,
      playersProcessed: 0,
      injuriesCreated: 0,
    };
  }

  if (game.date !== universe.currentDate) {
    throw new Error("Game health date mismatch.");
  }

  let current = initializePlayerHealth(universe);

  const workloads = new Map<number, {
    plateAppearances: number;
    battersFaced: number;
    outsRecorded: number;
  }>();

  function getWorkload(playerId: number) {
    let workload = workloads.get(playerId);

    if (!workload) {
      workload = {
        plateAppearances: 0,
        battersFaced: 0,
        outsRecorded: 0,
      };

      workloads.set(playerId, workload);
    }

    return workload;
  }

  for (const side of [box.home, box.away]) {
    for (const hitter of side.batting) {
      getWorkload(hitter.playerId)
        .plateAppearances += hitter.plateAppearances;
    }

    for (const pitcher of side.pitching) {
      const workload = getWorkload(pitcher.playerId);

      workload.battersFaced += pitcher.battersFaced;
      workload.outsRecorded += pitcher.outsRecorded;
    }
  }

  const fatigueByPlayer = new Map(
    current.playerHealth!.fatigue.map(
      row => [row.playerId, row]
    )
  );

  if (
    fatigueByPlayer.size !==
    current.playerHealth!.fatigue.length
  ) {
    throw new Error("Duplicate fatigue records.");
  }

  let playersProcessed = 0;
  let injuriesCreated = 0;

  for (const [playerId, workload] of workloads) {
    const player = current.players.find(
      row => row.id === playerId
    );

    if (
      !player ||
      player.organizationId === null ||
      ![game.homeTeamId, game.awayTeamId]
        .includes(player.organizationId)
    ) {
      throw new Error("Invalid game workload player.");
    }

    if (
      workload.plateAppearances === 0 &&
      workload.battersFaced === 0
    ) {
      continue;
    }

    let fatigue =
      fatigueByPlayer.get(playerId) ??
      createPlayerFatigue(playerId);

    if (workload.battersFaced > 0) {
      fatigue = accumulatePitcherFatigue(
        fatigue,
        {
          playerId,
          battersFaced: workload.battersFaced,
          outsRecorded: workload.outsRecorded,
        },
        game.date
      );
    } else {
      fatigue = accumulatePositionPlayerFatigue(
        fatigue,
        {
          playerId,
          plateAppearances: workload.plateAppearances,
          position: player.position,
          age: player.age,
        },
        game.date
      );
    }

    fatigueByPlayer.set(playerId, fatigue);

    playersProcessed++;

    const random = createSimulationRandom(
      JSON.stringify([
        franchiseSeed,
        "game-injury",
        game.season,
        gameId,
        playerId,
      ])
    );

    const injury = generatePlayerInjury(
      player,
      fatigue,
      workload,
      game.date,
      random,
      current.playerHealth!.injuries
    );

    if (injury) {
      current = recordPlayerInjury(
        current, injury
      );

      injuriesCreated++;
    }
  }

  return {
    universe: {
      ...current,
      playerHealth: {
        ...current.playerHealth!,
        fatigue: [...fatigueByPlayer.values()],
        processedGameIds: [
          ...(current.playerHealth!.processedGameIds ?? []),
          gameId,
        ],
      },
    },
    playersProcessed,
    injuriesCreated,
  };
}
