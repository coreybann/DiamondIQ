import type {
  GMUniverse,
} from "./universeTypes";

export function applyAnnualPlayerAging(
  universe: GMUniverse
) {
  const summary = {
    playersAged: 0,
    unknownAges: 0,
    alreadyProcessed: false,
  };

  if (
    !Number.isSafeInteger(universe.season) ||
    universe.season < 1877 ||
    universe.season > 9999
  ) {
    throw new Error("Invalid player aging season.");
  }

  const previousSeason = universe.season - 1;

  const archive = universe.seasonHistory?.archives.find(
    item => item.season === previousSeason
  );

  if (!archive) {
    throw new Error(
      "Previous season archive required for annual aging."
    );
  }

  if (
    universe.currentDate <= archive.postseasonCompletedDate
  ) {
    throw new Error(
      "Annual aging cannot precede the offseason."
    );
  }

  const lastSeason =
    universe.lastPlayerAgingSeason;

  if (lastSeason !== undefined) {
    if (
      !Number.isSafeInteger(lastSeason) ||
      lastSeason < 1876 ||
      lastSeason > universe.season
    ) {
      throw new Error("Invalid annual aging history.");
    }

    if (lastSeason === universe.season) {
      return {
        universe,
        summary: {
          ...summary,
          alreadyProcessed: true,
        },
      };
    }

    if (lastSeason !== previousSeason) {
      throw new Error(
        "Annual player aging cannot skip seasons."
      );
    }
  }

  const playerIds = new Set<number>();

  for (const player of universe.players) {
    if (playerIds.has(player.id)) {
      throw new Error("Duplicate player during annual aging.");
    }

    playerIds.add(player.id);

    if (
      player.age !== null &&
      (
        !Number.isSafeInteger(player.age) ||
        player.age < 0 ||
        player.age >= Number.MAX_SAFE_INTEGER
      )
    ) {
      throw new Error(
        `Invalid player age: ${player.id}`
      );
    }
  }

  const players = universe.players.map(player => {
    if (player.age === null) {
      summary.unknownAges++;
      return player;
    }

    summary.playersAged++;

    return {
      ...player,
      age: player.age + 1,
    };
  });

  const updated: GMUniverse = {
    ...universe,
    players,
    lastPlayerAgingSeason: universe.season,
  };

  return {
    universe: updated,
    summary,
  };
}
