import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMScheduledGame,
} from "./gameSimulationTypes";

import {
  simulateBaseballGame,
  type GMGameTeamInput,
} from "./simulateBaseballGame";

import {
  createGameRandom,
} from "./simulationRandom";

import {
  buildGameBoxScore,
} from "./buildGameBoxScore";

import {
  createSeasonStatistics,
  accumulateSeasonStatistics,
} from "./accumulateSeasonStatistics";

import {
  createSimulatedStandings,
  accumulateSimulatedStandings,
} from "./accumulateSimulatedStandings";

export function completeSimulatedGame(
  universe: GMUniverse,
  franchiseSeed: string,
  gameId: string,
  home: GMGameTeamInput,
  away: GMGameTeamInput
): GMUniverse {
  const simulation = universe.gameSimulation;

  if (
    !simulation ||
    simulation.season !== universe.season
  ) {
    throw new Error("Game simulation is not initialized.");
  }

  const game = simulation.games.find(
    game => game.id === gameId
  );

  if (!game) {
    throw new Error("Scheduled game not found.");
  }

  if (game.status === "completed") {
    return universe;
  }

  if (
    game.status !== "scheduled" ||
    game.result !== null
  ) {
    throw new Error("Game is not eligible for completion.");
  }

  if (game.date !== universe.currentDate) {
    throw new Error("Game must be played on its scheduled date.");
  }

  if (
    simulation.lastSimulatedDate &&
    simulation.lastSimulatedDate > game.date
  ) {
    throw new Error("Games must be simulated chronologically.");
  }

  if (
    simulation.games.some(candidate =>
      candidate.status === "scheduled" &&
      candidate.date < game.date
    )
  ) {
    throw new Error("Earlier scheduled games remain incomplete.");
  }

  if (
    home.teamId !== game.homeTeamId ||
    away.teamId !== game.awayTeamId
  ) {
    throw new Error("Game teams do not match schedule.");
  }

  for (const input of [home, away]) {
    const team = universe.teams.find(
      team => team.id === input.teamId
    );

    if (!team) {
      throw new Error("Unknown game organization.");
    }

    const profiles = [
      ...input.lineup,
      input.startingPitcher,
      ...input.bullpen,
    ];

    for (const profile of profiles) {
      const player = universe.players.find(
        player => player.id === profile.playerId
      );

      if (
        !player ||
        player.organizationId !== team.id ||
        !team.playerIds.includes(player.id) ||
        player.rosterStatus === "injured" ||
        player.rosterStatus === "free-agent" ||
        player.rosterStatus === "designated-for-assignment" ||
        universe.dfaRecords?.some(record =>
          record.playerId === player.id &&
          record.resolvedDate === null
        )
      ) {
        throw new Error(
          "Ineligible game participant: " +
          profile.playerId
        );
      }

      if (
        game.gameType !== "spring-training" &&
        (
          !player.onActiveRoster ||
          !player.onFortyMan ||
          player.rosterStatus !== "active"
        )
      ) {
        throw new Error(
          "Player is not on the active roster: " +
          player.id
        );
      }
    }
  }

  if (
    simulation.seasonStatistics?.processedGameIds.includes(gameId) ||
    simulation.simulatedStandings?.processedGameIds.includes(gameId) ||
    simulation.boxScores?.some(box => box.gameId === gameId)
  ) {
    throw new Error("Game accounting is inconsistent.");
  }

  if (
    simulation.games.some(candidate =>
      candidate.status === "completed"
    ) &&
    (
      !simulation.seasonStatistics ||
      !simulation.simulatedStandings ||
      !simulation.boxScores
    )
  ) {
    throw new Error("Previous game accounting is missing.");
  }

  const simulated = simulateBaseballGame(
    game,
    home,
    away,
    createGameRandom(
      franchiseSeed,
      universe.season,
      game.id
    )
  );

  const completed: GMScheduledGame = {
    ...game,
    status: "completed",
    result: simulated.result,
  };

  const boxScore = buildGameBoxScore(simulated);

  const statistics = accumulateSeasonStatistics(
    simulation.seasonStatistics ??
      createSeasonStatistics(universe.season),
    completed,
    boxScore
  );

  const standings = accumulateSimulatedStandings(
    simulation.simulatedStandings ??
      createSimulatedStandings(
        universe.season,
        universe.teams.map(team => team.id)
      ),
    completed
  );

  return {
    ...universe,
    gameSimulation: {
      ...simulation,
      games: simulation.games.map(candidate =>
        candidate.id === game.id
          ? completed
          : candidate
      ),
      seasonStatistics: statistics,
      simulatedStandings: standings,
      boxScores: [
        ...(simulation.boxScores ?? []),
        boxScore,
      ],
      lastSimulatedDate: game.date,
    },
  };
}
