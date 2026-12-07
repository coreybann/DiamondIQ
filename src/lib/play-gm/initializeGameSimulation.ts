import type { GMUniverse } from "./universeTypes";
import type { GMScheduledGame } from "./gameSimulationTypes";

export function initializeGameSimulation(
  universe: GMUniverse,
  games: readonly GMScheduledGame[]
): GMUniverse {
  if (universe.gameSimulation?.season === universe.season) {
    return universe;
  }

  if (universe.gameSimulation) {
    throw new Error(
      "Previous season simulation must be archived first."
    );
  }

  const teamIds = new Set(
    universe.teams.map(team => team.id)
  );

  if (teamIds.size !== 30 || universe.teams.length !== 30) {
    throw new Error("Simulation requires 30 unique teams.");
  }

  const gameIds = new Set<string>();

  const regularSeasonCounts = new Map(
    universe.teams.map(team => [team.id, 0])
  );

  const homeCounts = new Map(
    universe.teams.map(team => [team.id, 0])
  );

  const awayCounts = new Map(
    universe.teams.map(team => [team.id, 0])
  );

  for (const game of games) {
    if (!game.id || gameIds.has(game.id)) {
      throw new Error("Duplicate or invalid game ID.");
    }

    gameIds.add(game.id);

    if (game.season !== universe.season) {
      throw new Error("Game belongs to another season.");
    }

    const parsed = new Date(game.date + "T00:00:00Z");

    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== game.date ||
      parsed.getUTCFullYear() !== universe.season
    ) {
      throw new Error("Invalid scheduled game date.");
    }

    if (
      !teamIds.has(game.homeTeamId) ||
      !teamIds.has(game.awayTeamId) ||
      game.homeTeamId === game.awayTeamId
    ) {
      throw new Error("Invalid scheduled matchup.");
    }

    if (
      game.gameType !== "spring-training" &&
      game.gameType !== "regular-season"
    ) {
      throw new Error("Invalid initial game type.");
    }

    if (
      game.status !== "scheduled" ||
      game.result !== null
    ) {
      throw new Error("Initial games cannot contain results.");
    }

    if (
      !Number.isInteger(game.gameNumber) ||
      game.gameNumber < 1 ||
      !Number.isInteger(game.scheduledInnings) ||
      game.scheduledInnings < 1 ||
      game.scheduledInnings > 9
    ) {
      throw new Error("Invalid scheduled game format.");
    }

    if (
      game.source !== "mlb-schedule" &&
      game.source !== "simulated"
    ) {
      throw new Error("Invalid schedule source.");
    }

    if (game.gameType === "regular-season") {
      for (const teamId of [
        game.homeTeamId,
        game.awayTeamId,
      ]) {
        regularSeasonCounts.set(
          teamId,
          (regularSeasonCounts.get(teamId) ?? 0) + 1
        );
      }

      homeCounts.set(
        game.homeTeamId,
        (homeCounts.get(game.homeTeamId) ?? 0) + 1
      );

      awayCounts.set(
        game.awayTeamId,
        (awayCounts.get(game.awayTeamId) ?? 0) + 1
      );
    }
  }

  for (const team of universe.teams) {
    if (
      regularSeasonCounts.get(team.id) !== 162 ||
      homeCounts.get(team.id) !== 81 ||
      awayCounts.get(team.id) !== 81
    ) {
      throw new Error(
        team.name + " has an incomplete or unbalanced schedule."
      );
    }
  }

  const sources = new Set(
    games.map(game => game.source)
  );

  const scheduleSource =
    sources.size > 1
      ? "mixed"
      : games[0].source;

  return {
    ...universe,
    gameSimulation: {
      season: universe.season,
      modelVersion: 1,
      scheduleSource,
      games: structuredClone([...games]).sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.gameNumber - b.gameNumber ||
          a.id.localeCompare(b.id)
      ),
      lastSimulatedDate: null,
    },
  };
}
