import {
  initializeWorldSeries,
  selectWorldSeriesHomeField,
} from "../../src/lib/play-gm/initializeWorldSeries";

import {
  advancePostseasonRound,
} from "../../src/lib/play-gm/advancePostseasonRound";

import {
  resolvePostseasonSeries,
  processAndResolvePostseasonGame,
} from "../../src/lib/play-gm/resolvePostseasonSeries";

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



const originalSnapshot = structuredClone(scheduled);

assert.equal(
  advancePostseasonRound(scheduled),
  scheduled
);

pass("Incomplete Wild Card round cannot advance");

let current = scheduled;

// Play the Wild Card round with every lower seed winning.

for (let gameIndex = 0; gameIndex < 2; gameIndex++) {
  for (const item of scheduled.postseason!.series) {
    const gameId = item.gameIds[gameIndex];

    current = processAndResolvePostseasonGame(
      completeGame(current, gameId, false),
      gameId
    ).universe;
  }
}

assert.equal(
  current.postseason!.qualifiers.filter(
    team => team.eliminated
  ).length,
  4
);

pass("All four Wild Card losing teams eliminated");

const wildCardComplete = current;

const divisionReady =
  advancePostseasonRound(wildCardComplete);

assert.equal(
  divisionReady.postseason!.currentRound,
  "division-series"
);

const divisionSeries =
  divisionReady.postseason!.series.filter(
    item => item.round === "division-series"
  );

assert.equal(divisionSeries.length, 4);

pass("Four Division Series generated automatically");

for (const item of divisionSeries) {
  const higher = qualifiers.find(
    team => team.teamId === item.higherSeedTeamId
  )!;

  const lower = qualifiers.find(
    team => team.teamId === item.lowerSeedTeamId
  )!;

  assert.ok(
    (higher.seed === 1 && lower.seed === 5) ||
    (higher.seed === 2 && lower.seed === 6)
  );
}

pass("Wild Card upsets preserve fixed bracket without reseeding");

assert.ok(
  divisionSeries.every(
    item =>
      item.bestOf === 5 &&
      item.winsRequired === 3 &&
      item.homeFieldTeamId === item.higherSeedTeamId
  )
);

pass("Division Series format and home-field advantage established");

assert.ok(
  divisionSeries.every(
    item =>
      item.gameIds.length === 0 &&
      item.higherSeedWins === 0 &&
      item.lowerSeedWins === 0 &&
      item.status === "scheduled"
  )
);

pass("New Division Series begin without premature results");

assert.deepEqual(
  divisionReady.postseason!.series.filter(
    item => item.round === "wild-card"
  ),
  wildCardComplete.postseason!.series
);

pass("Completed Wild Card results preserved");

assert.equal(
  advancePostseasonRound(divisionReady),
  divisionReady
);

pass("Repeated advancement cannot duplicate Division Series");

const divisionScheduled =
  coordinatePostseasonCalendar(divisionReady);

current = divisionScheduled;

const activeDivisionSeries =
  current.postseason!.series.filter(
    item => item.round === "division-series"
  );

// Simulate lower-seed sweeps in all Division Series.

for (let gameIndex = 0; gameIndex < 3; gameIndex++) {
  for (const item of activeDivisionSeries) {
    const gameId = item.gameIds[gameIndex];

    const game = current.gameSimulation!.games.find(
      entry => entry.id === gameId
    )!;

    current = processAndResolvePostseasonGame(
      completeGame(
        current,
        gameId,
        game.homeTeamId === item.lowerSeedTeamId
      ),
      gameId
    ).universe;
  }
}

assert.equal(
  current.postseason!.qualifiers.filter(
    team => !team.eliminated
  ).length,
  4
);

pass("Four teams survive completed Division Series");

const championshipReady =
  advancePostseasonRound(current);

assert.equal(
  championshipReady.postseason!.currentRound,
  "championship-series"
);

const championshipSeries =
  championshipReady.postseason!.series.filter(
    item => item.round === "championship-series"
  );

assert.equal(championshipSeries.length, 2);

pass("ALCS and NLCS generated automatically");

for (const item of championshipSeries) {
  const higher = qualifiers.find(
    team => team.teamId === item.higherSeedTeamId
  )!;

  const lower = qualifiers.find(
    team => team.teamId === item.lowerSeedTeamId
  )!;

  assert.equal(higher.league, item.league);
  assert.equal(lower.league, item.league);
  assert.equal(higher.seed, 5);
  assert.equal(lower.seed, 6);
}

pass("Championship Series contains surviving teams from each league");

assert.ok(
  championshipSeries.every(
    item =>
      item.bestOf === 7 &&
      item.winsRequired === 4 &&
      item.homeFieldTeamId === item.higherSeedTeamId
  )
);

pass("Championship Series uses best-of-seven format and higher-seed home field");

const championshipScheduled =
  coordinatePostseasonCalendar(
    championshipReady
  );

assert.equal(
  championshipScheduled.gameSimulation!.games.length -
    championshipReady.gameSimulation!.games.length,
  14
);

pass("Championship Series integrates with postseason calendar");

assert.equal(
  advancePostseasonRound(championshipScheduled),
  championshipScheduled
);

pass("Championship Series advancement remains reserved for next stage");


const championshipSnapshot =
  structuredClone(championshipScheduled);

assert.equal(
  initializeWorldSeries(championshipScheduled),
  championshipScheduled
);

pass("Incomplete league championships cannot advance");

current = championshipScheduled;

const activeChampionshipSeries =
  current.postseason!.series.filter(
    item => item.round === "championship-series"
  );

for (let gameIndex = 0; gameIndex < 4; gameIndex++) {
  for (const item of activeChampionshipSeries) {
    const gameId = item.gameIds[gameIndex];

    const game = current.gameSimulation!.games.find(
      entry => entry.id === gameId
    )!;

    current = processAndResolvePostseasonGame(
      completeGame(
        current,
        gameId,
        game.homeTeamId === item.higherSeedTeamId
      ),
      gameId
    ).universe;
  }
}

assert.equal(
  current.postseason!.qualifiers.filter(
    team => !team.eliminated
  ).length,
  2
);

pass("Only two league champions survive championship rounds");

const championshipComplete = current;

const worldReady =
  initializeWorldSeries(championshipComplete);

const postseason = worldReady.postseason!;

const alChampion = postseason.qualifiers.find(
  team =>
    team.teamId ===
      postseason.americanLeagueChampionTeamId
)!;

const nlChampion = postseason.qualifiers.find(
  team =>
    team.teamId ===
      postseason.nationalLeagueChampionTeamId
)!;

assert.equal(alChampion.league, "AL");
assert.equal(nlChampion.league, "NL");

pass("American League and National League champions recorded");

assert.equal(alChampion.eliminated, false);
assert.equal(nlChampion.eliminated, false);

pass("Both league champions remain eligible for World Series");

assert.equal(
  postseason.currentRound,
  "world-series"
);

const worldMatchups = postseason.series.filter(
  item => item.round === "world-series"
);

assert.equal(worldMatchups.length, 1);

const worldSeries = worldMatchups[0];

pass("Exactly one World Series matchup generated");

assert.deepEqual(
  [
    worldSeries.higherSeedTeamId,
    worldSeries.lowerSeedTeamId,
  ].sort((a, b) => a - b),
  [
    alChampion.teamId,
    nlChampion.teamId,
  ].sort((a, b) => a - b)
);

assert.equal(worldSeries.league, null);

pass("World Series features both league champions");

assert.equal(worldSeries.bestOf, 7);
assert.equal(worldSeries.winsRequired, 4);

pass("World Series uses best-of-seven format");

assert.equal(
  worldSeries.homeFieldTeamId,
  selectWorldSeriesHomeField(
    alChampion,
    nlChampion
  )
);

pass("World Series home field assigned using regular-season record");

const stronger = {
  ...alChampion,
  seed: 6,
  regularSeasonWins: 100,
  regularSeasonLosses: 62,
};

const weaker = {
  ...nlChampion,
  seed: 1,
  regularSeasonWins: 95,
  regularSeasonLosses: 67,
};

assert.equal(
  selectWorldSeriesHomeField(stronger, weaker),
  stronger.teamId
);

pass("Better regular-season record overrides postseason seed");

const tied = {
  ...weaker,
  regularSeasonWins: 100,
  regularSeasonLosses: 62,
};

assert.equal(
  selectWorldSeriesHomeField(stronger, tied),
  selectWorldSeriesHomeField(tied, stronger)
);

pass("Tied regular-season records use deterministic provisional fallback");

assert.equal(worldSeries.higherSeedWins, 0);
assert.equal(worldSeries.lowerSeedWins, 0);
assert.equal(worldSeries.winnerTeamId, null);
assert.equal(worldSeries.loserTeamId, null);

assert.equal(
  postseason.worldSeriesChampionTeamId,
  null
);

pass("World championship remains unresolved before games are played");

const worldScheduled =
  coordinatePostseasonCalendar(worldReady);

const worldGames =
  worldScheduled.gameSimulation!.games.filter(
    game =>
      game.id.startsWith(
        worldSeries.id + "-game-"
      )
  );

assert.equal(worldGames.length, 7);

pass("Seven potential World Series games scheduled");

assert.deepEqual(
  worldGames.map(
    game =>
      game.homeTeamId ===
        worldSeries.homeFieldTeamId
  ),
  [
    true, true,
    false, false, false,
    true, true,
  ]
);

pass("World Series schedule follows two-three-two home-field rotation");

assert.equal(
  initializeWorldSeries(worldScheduled),
  worldScheduled
);

pass("Repeated initialization cannot duplicate World Series");

assert.throws(() =>
  selectWorldSeriesHomeField(
    alChampion,
    alChampion
  )
);

assert.throws(() =>
  selectWorldSeriesHomeField(
    {
      ...alChampion,
      regularSeasonWins: -1,
    },
    nlChampion
  )
);

pass("Invalid World Series participants and records rejected");

assert.deepEqual(
  worldScheduled.postseason!.series.filter(
    item => item.round !== "world-series"
  ),
  championshipComplete.postseason!.series
);

pass("Previous postseason rounds preserved");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(worldScheduled)
  ).postseason,
  worldScheduled.postseason
);

pass("League championships and World Series survive save serialization");

assert.deepEqual(
  worldScheduled.gameSimulation!.simulatedStandings,
  scheduled.gameSimulation!.simulatedStandings
);

assert.deepEqual(
  worldScheduled.players,
  scheduled.players
);

assert.deepEqual(
  worldScheduled.teams,
  scheduled.teams
);

assert.deepEqual(
  championshipScheduled,
  championshipSnapshot
);

pass("Regular-season standings rosters payroll and original state preserved");

console.log();
console.log("AL champion:", alChampion.teamId);
console.log("NL champion:", nlChampion.teamId);
console.log("World Series home field:", worldSeries.homeFieldTeamId);
console.log("Potential World Series games:", worldGames.length);
console.log("ALL 18 WORLD SERIES INITIALIZATION CHECKS PASSED");
