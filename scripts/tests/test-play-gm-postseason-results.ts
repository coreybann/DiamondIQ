import {
  processPostseasonGameResult,
} from "../../src/lib/play-gm/processPostseasonGameResult";

import {
  POSTSEASON_ROUND_ORDER,
  getNextPostseasonRound,
  addPostseasonCalendarDays,
  getPostseasonRoundStartDate,
  coordinatePostseasonCalendar,
} from "../../src/lib/play-gm/postseasonCalendar";

import {
  buildPostseasonSeriesSchedule,
  schedulePostseasonRound,
  getPostseasonHomeFieldPattern,
  getPostseasonGameDayOffsets,
} from "../../src/lib/play-gm/schedulePostseasonSeries";

import {
  buildWildCardSeries,
  initializePostseasonBracket,
  getWildCardBracketPath,
  getWildCardDivisionSeriesOpponent,
} from "../../src/lib/play-gm/initializePostseasonBracket";

import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  MLB_POSTSEASON_DIVISIONS,
} from "../../src/lib/play-gm/postseasonLeagueAlignment";

import {
  seedPostseasonTeams,
  getPostseasonFirstRoundByes,
  initializePostseasonQualification,
} from "../../src/lib/play-gm/initializePostseasonQualification";

function pass(label: string) {
  console.log(label + ": PASS");
}

const records = MLB_POSTSEASON_DIVISIONS.flatMap(
  (division, divisionIndex) =>
    division.teamIds.map((teamId, index) => {
      const wins =
        [101, 90, 81, 72, 61][index] +
        (divisionIndex % 2 === 0 ? 1 : -1);

      return {
        teamId,
        wins,
        losses: 162 - wins,
        runsScored: 850 - index * 50,
        runsAllowed: 650 + index * 25,
      };
    })
);

const qualifiers = seedPostseasonTeams(records);

assert.equal(qualifiers.length, 12);

pass("Twelve postseason seeds generated");

for (const league of ["AL", "NL"] as const) {
  const teams = qualifiers.filter(
    team => team.league === league
  );

  assert.deepEqual(
    teams.map(team => team.seed),
    [1, 2, 3, 4, 5, 6]
  );
}

pass("Each league receives unique seeds one through six");

assert.ok(
  qualifiers
    .filter(team => team.seed <= 3)
    .every(
      team => team.qualification === "division-winner"
    )
);

pass("Division winners occupy the top three seeds");

assert.ok(
  qualifiers
    .filter(team => team.seed >= 4)
    .every(
      team => team.qualification === "wild-card"
    )
);

pass("Wild Card teams occupy seeds four through six");

for (const league of ["AL", "NL"] as const) {
  const teams = qualifiers.filter(
    team => team.league === league
  );

  for (const group of [
    teams.slice(0, 3),
    teams.slice(3, 6),
  ]) {
    assert.ok(
      group.every(
        (team, index) =>
          index === 0 ||
          group[index - 1].regularSeasonWins >=
            team.regularSeasonWins
      )
    );
  }
}

pass("Division winners and Wild Cards ranked independently");

const altered = records.map(record => ({
  ...record,
}));

const firstDivision = MLB_POSTSEASON_DIVISIONS[0];

const secondDivision = MLB_POSTSEASON_DIVISIONS[1];

const strongWildCard = altered.find(
  team => team.teamId === firstDivision.teamIds[1]
)!;

const weakDivisionWinner = altered.find(
  team => team.teamId === secondDivision.teamIds[0]
)!;

strongWildCard.wins += 8;
strongWildCard.losses -= 8;

weakDivisionWinner.wins -= 8;
weakDivisionWinner.losses += 8;

const alteredSeeds =
  seedPostseasonTeams(altered);

const wildCard = alteredSeeds.find(
  team => team.teamId === strongWildCard.teamId
)!;

const divisionWinner = alteredSeeds.find(
  team => team.teamId === weakDivisionWinner.teamId
)!;

assert.ok(
  wildCard.regularSeasonWins >
    divisionWinner.regularSeasonWins
);

assert.equal(wildCard.seed, 4);
assert.ok(divisionWinner.seed <= 3);

pass("Stronger Wild Card records cannot displace division winners");

for (const league of ["AL", "NL"] as const) {
  const byes = getPostseasonFirstRoundByes(
    qualifiers,
    league
  );

  assert.deepEqual(
    byes.map(team => team.seed),
    [1, 2]
  );
}

pass("Top two division winners in each league receive first-round byes");

assert.equal(
  qualifiers.filter(team => team.seed >= 3).length,
  8
);

pass("Eight teams remain eligible for Wild Card Series");

assert.ok(
  qualifiers.every(
    team =>
      team.eliminated === false &&
      team.eliminatedRound === null
  )
);

pass("All qualified organizations begin postseason undefeated and active");

assert.deepEqual(
  seedPostseasonTeams([...records].reverse()),
  qualifiers
);

pass("Postseason seeding is deterministic");

assert.throws(() =>
  getPostseasonFirstRoundByes(
    qualifiers.filter(
      team => !(team.league === "AL" && team.seed === 1)
    ),
    "AL"
  )
);

pass("Incomplete postseason seeding rejected");

// Build a complete synthetic schedule for persistence tests.
// Each of 15 round-robin matchups is repeated six times,
// except the unused bye pairing in each rotation.

const teamIds = records.map(team => team.teamId);

const rotation = [...teamIds];

const games: NonNullable<
  GMUniverse["gameSimulation"]
>["games"] = [];

for (let round = 0; round < 29; round++) {
  const repetitions = round < 17 ? 6 : 5;

  for (let repeat = 0; repeat < repetitions; repeat++) {
    for (let index = 0; index < 15; index++) {
      const homeTeamId = rotation[index];
      const awayTeamId = rotation[29 - index];

      games.push({
        id: `fixture-${games.length + 1}`,
        season: 2027,
        date: "2027-09-26",
        gameType: "regular-season" as const,
        homeTeamId,
        awayTeamId,
        status: "completed" as const,
        gameNumber: 1,
        scheduledInnings: 9,
        source: "simulated" as const,
        result: {
          homeRuns: 5,
          awayRuns: 3,
          innings: 9,
          winningTeamId: homeTeamId,
          losingTeamId: awayTeamId,
          completedDate: "2027-09-26",
        },
      });
    }
  }

  rotation.splice(
    1,
    0,
    rotation.pop()!
  );
}

assert.equal(games.length, 2430);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05",
  currentDate: "2027-09-26",
  season: 2027,
  players: [],
  transactions: [],
  teams: teamIds.map(id => ({
    id,
    name: `Team ${id}`,
    abbreviation: String(id),
    playerIds: [],
    payrollMillions: 0,
    payrollKnown: false,
  })),
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games,
    lastSimulatedDate: "2027-09-26",
    simulatedStandings: {
      season: 2027,
      processedGameIds: games.map(game => game.id),
      teams: records.map(record => ({
        ...record,
        homeWins: Math.floor(record.wins / 2),
        homeLosses: Math.floor(record.losses / 2),
        awayWins: Math.ceil(record.wins / 2),
        awayLosses: Math.ceil(record.losses / 2),
        streak: 0,
        lastTen: [],
      })),
    },
  },
};





const qualified =
  initializePostseasonQualification(universe);

const bracket =
  initializePostseasonBracket(qualified);

const scheduled =
  coordinatePostseasonCalendar(bracket);

const snapshot = structuredClone(scheduled);

const opening = scheduled.postseason!.series[0];

type Game = NonNullable<
  GMUniverse["gameSimulation"]
>["games"][number];

function completeGame(
  current: GMUniverse,
  gameId: string,
  homeWins: boolean
): GMUniverse {
  const game = current.gameSimulation!.games.find(
    item => item.id === gameId
  )!;

  const completed: Game = {
    ...game,
    status: "completed",
    result: {
      homeRuns: homeWins ? 5 : 2,
      awayRuns: homeWins ? 2 : 5,
      innings: 9,
      winningTeamId: homeWins
        ? game.homeTeamId
        : game.awayTeamId,
      losingTeamId: homeWins
        ? game.awayTeamId
        : game.homeTeamId,
      completedDate: game.date,
    },
  };

  return {
    ...current,
    currentDate: game.date,
    gameSimulation: {
      ...current.gameSimulation!,
      games: current.gameSimulation!.games.map(
        item => item.id === gameId
          ? completed
          : item
      ),
    },
  };
}

const firstGame = completeGame(
  scheduled,
  opening.gameIds[0],
  true
);

const first = processPostseasonGameResult(
  firstGame,
  opening.gameIds[0]
);

assert.equal(first.processed, true);
assert.equal(first.seriesClinched, false);
assert.equal(first.series.higherSeedWins, 1);
assert.equal(first.series.lowerSeedWins, 0);

pass("Completed postseason game updates series win totals");

assert.equal(first.series.status, "in-progress");

pass("Series enters active status after first completed game");

assert.equal(first.series.winnerTeamId, null);
assert.equal(first.series.loserTeamId, null);

pass("Series winner remains unresolved before clinching");

assert.deepEqual(
  first.series.completedGameIds,
  [opening.gameIds[0]]
);

assert.deepEqual(
  first.universe.postseason!.processedGameIds,
  [opening.gameIds[0]]
);

pass("Game processing history recorded persistently");

const duplicate = processPostseasonGameResult(
  first.universe,
  opening.gameIds[0]
);

assert.equal(duplicate.processed, false);
assert.equal(duplicate.seriesClinched, false);
assert.equal(duplicate.universe, first.universe);

pass("Duplicate processing cannot increase series wins");

const secondGame = completeGame(
  first.universe,
  opening.gameIds[1],
  true
);

const sweep = processPostseasonGameResult(
  secondGame,
  opening.gameIds[1]
);

assert.equal(sweep.seriesClinched, true);
assert.equal(sweep.series.higherSeedWins, 2);
assert.equal(sweep.series.lowerSeedWins, 0);
assert.equal(sweep.series.status, "completed");

pass("Two Wild Card wins clinch best-of-three series");

assert.equal(
  sweep.series.winnerTeamId,
  opening.higherSeedTeamId
);

assert.equal(
  sweep.series.loserTeamId,
  opening.lowerSeedTeamId
);

assert.equal(
  sweep.series.completedDate,
  secondGame.currentDate
);

pass("Series winner loser and completion date recorded");

const splitGame = completeGame(
  first.universe,
  opening.gameIds[1],
  false
);

const split = processPostseasonGameResult(
  splitGame,
  opening.gameIds[1]
);

assert.equal(split.series.higherSeedWins, 1);
assert.equal(split.series.lowerSeedWins, 1);
assert.equal(split.seriesClinched, false);

pass("Split series remains unresolved");

const decidingGame = completeGame(
  split.universe,
  opening.gameIds[2],
  false
);

const upset = processPostseasonGameResult(
  decidingGame,
  opening.gameIds[2]
);

assert.equal(upset.seriesClinched, true);
assert.equal(upset.series.higherSeedWins, 1);
assert.equal(upset.series.lowerSeedWins, 2);

assert.equal(
  upset.series.winnerTeamId,
  opening.lowerSeedTeamId
);

pass("Lower-seeded team can win deciding game and advance");

assert.throws(() =>
  processPostseasonGameResult(
    completeGame(
      sweep.universe,
      opening.gameIds[2],
      true
    ),
    opening.gameIds[2]
  )
);

pass("Clinched series rejects additional game results");

assert.throws(() =>
  processPostseasonGameResult(
    scheduled,
    opening.gameIds[0]
  )
);

pass("Unplayed postseason games cannot update series results");

assert.throws(() =>
  processPostseasonGameResult(
    completeGame(
      scheduled,
      opening.gameIds[1],
      true
    ),
    opening.gameIds[1]
  )
);

pass("Out-of-order postseason game processing rejected");

assert.throws(() =>
  processPostseasonGameResult(
    scheduled,
    games[0].id
  )
);

assert.throws(() =>
  processPostseasonGameResult(
    scheduled,
    "missing-game"
  )
);

pass("Regular-season and unknown games rejected");

const invalidScore: GMUniverse = {
  ...firstGame,
  gameSimulation: {
    ...firstGame.gameSimulation!,
    games: firstGame.gameSimulation!.games.map(
      game => game.id === opening.gameIds[0]
        ? {
            ...game,
            result: {
              ...game.result!,
              homeRuns: 5,
              awayRuns: 5,
            },
          }
        : game
    ),
  },
};

assert.throws(() =>
  processPostseasonGameResult(
    invalidScore,
    opening.gameIds[0]
  )
);

pass("Tied postseason game results rejected");

assert.deepEqual(
  sweep.universe.postseason!.series.slice(1),
  scheduled.postseason!.series.slice(1)
);

pass("Unrelated playoff series remain unchanged");

assert.deepEqual(
  sweep.universe.gameSimulation,
  secondGame.gameSimulation
);

assert.deepEqual(
  sweep.universe.teams,
  scheduled.teams
);

assert.deepEqual(
  sweep.universe.players,
  scheduled.players
);

assert.deepEqual(scheduled, snapshot);

pass("Game results rosters payroll and original state preserved");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(sweep.universe)
  ).postseason,
  sweep.universe.postseason
);

pass("Series results survive save serialization");

console.log("Sweep: 2-0");
console.log("Deciding-game upset: 1-2");

console.log("ALL 17 POSTSEASON RESULT CHECKS PASSED");
