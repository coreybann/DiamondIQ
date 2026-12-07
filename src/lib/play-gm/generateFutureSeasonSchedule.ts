import type {
  GMUniverse,
} from "./universeTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

type Game = NonNullable<
  GMUniverse["gameSimulation"]
>["games"][number];

export function generateFutureSeasonSchedule(
  season: number,
  teamIds: readonly number[],
  franchiseSeed: string
): Game[] {
  if (
    !Number.isSafeInteger(season) ||
    season < 2022 ||
    season > 9998 ||
    !franchiseSeed.trim()
  ) {
    throw new Error("Invalid future schedule inputs.");
  }

  if (
    teamIds.length !== 30 ||
    new Set(teamIds).size !== 30 ||
    teamIds.some(
      id => !Number.isSafeInteger(id) || id <= 0
    )
  ) {
    throw new Error("Thirty unique organizations required.");
  }

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      "future-season-schedule",
      season,
    ])
  );

  const teams = [...teamIds].sort((a, b) => a - b);

  for (let i = teams.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));

    [teams[i], teams[j]] = [
      teams[j],
      teams[i],
    ];
  }

  type Matchup = {
    homeTeamId: number;
    awayTeamId: number;
  };

  const rounds: Matchup[][] = [];

  const rotation = [...teams];

  for (let round = 0; round < 29; round++) {
    const matchups: Matchup[] = [];

    for (let i = 0; i < 15; i++) {
      matchups.push({
        homeTeamId: rotation[i],
        awayTeamId: rotation[29 - i],
      });
    }

    rounds.push(matchups);

    rotation.splice(
      1,
      0,
      rotation.pop()!
    );
  }

  const regularRounds: Matchup[][] = [];

  for (let round = 0; round < 29; round++) {
    const matchups = rounds[round];

    const repetitions = round < 23 ? 3 : 2;

    for (let series = 0; series < repetitions; series++) {
      regularRounds.push(
        matchups.map(matchup => ({ ...matchup }))
      );

      regularRounds.push(
        matchups.map(matchup => ({
          homeTeamId: matchup.awayTeamId,
          awayTeamId: matchup.homeTeamId,
        }))
      );
    }
  }

  // Shuffle complete rounds rather than individual
  // games so no club can be scheduled twice in a day.
  for (let i = regularRounds.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));

    [regularRounds[i], regularRounds[j]] = [
      regularRounds[j],
      regularRounds[i],
    ];
  }

  const games: Game[] = [];

  function dateAfter(
    start: string,
    days: number
  ): string {
    const date = new Date(
      `${start}T00:00:00.000Z`
    );

    date.setUTCDate(
      date.getUTCDate() + days
    );

    return date.toISOString().slice(0, 10);
  }

  function addRound(
    matchups: Matchup[],
    date: string,
    gameType: "spring-training" | "regular-season"
  ) {
    for (const matchup of matchups) {
      games.push({
        id: `sim-${season}-${gameType}-${date}-${matchup.homeTeamId}-${matchup.awayTeamId}`,
        season,
        date,
        gameType,
        homeTeamId: matchup.homeTeamId,
        awayTeamId: matchup.awayTeamId,
        status: "scheduled",
        gameNumber: 1,
        scheduledInnings: 9,
        source: "simulated",
        result: null,
      });
    }
  }

  // Thirty spring games per organization:
  // fifteen matchups with reciprocal home dates.
  for (let round = 0; round < 15; round++) {
    const matchups = rounds[round];

    addRound(
      matchups,
      dateAfter(`${season}-02-20`, round * 2),
      "spring-training"
    );

    addRound(
      matchups.map(matchup => ({
        homeTeamId: matchup.awayTeamId,
        awayTeamId: matchup.homeTeamId,
      })),
      dateAfter(`${season}-02-20`, round * 2 + 1),
      "spring-training"
    );
  }

  // One league-wide rest day after every six
  // regular-season playing dates.
  for (
    let round = 0;
    round < regularRounds.length;
    round++
  ) {
    const offset =
      round + Math.floor(round / 6);

    addRound(
      regularRounds[round],
      dateAfter(`${season}-03-25`, offset),
      "regular-season"
    );
  }

  return games.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.id.localeCompare(b.id)
  );
}
