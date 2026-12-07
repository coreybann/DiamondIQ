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

const snapshot = structuredClone(bracket);

const startDate = "2027-09-28";

const scheduled = schedulePostseasonRound(
  bracket,
  startDate
);

const postseason = scheduled.postseason!;

const playoffGames =
  scheduled.gameSimulation!.games.filter(
    game => game.gameType === "postseason"
  );

assert.equal(playoffGames.length, 12);

pass("Twelve potential Wild Card games scheduled");

assert.equal(
  new Set(
    playoffGames.map(game => game.id)
  ).size,
  12
);

pass("Postseason games receive unique identifiers");

for (const item of postseason.series) {
  assert.equal(item.gameIds.length, 3);
  assert.equal(item.startDate, startDate);

  const games = playoffGames.filter(
    game => item.gameIds.includes(game.id)
  );

  assert.equal(games.length, 3);

  assert.deepEqual(
    games.map(game => game.date),
    [
      "2027-09-28",
      "2027-09-29",
      "2027-09-30",
    ]
  );

  assert.ok(
    games.every(
      game => game.homeTeamId === item.homeFieldTeamId
    )
  );
}

pass("Wild Card Series scheduled on consecutive days at higher seed ballparks");

assert.ok(
  playoffGames.every(
    game =>
      game.status === "scheduled" &&
      game.result === null &&
      game.scheduledInnings === 9 &&
      game.source === "simulated"
  )
);

pass("Postseason games begin without simulated results");

assert.deepEqual(
  getPostseasonHomeFieldPattern("division-series"),
  [true, true, false, false, true]
);

pass("Division Series uses two-two-one home-field rotation");

assert.deepEqual(
  getPostseasonHomeFieldPattern("championship-series"),
  [true, true, false, false, false, true, true]
);

assert.deepEqual(
  getPostseasonHomeFieldPattern("world-series"),
  [true, true, false, false, false, true, true]
);

pass("Seven-game series use two-three-two home-field rotation");

assert.deepEqual(
  getPostseasonGameDayOffsets("division-series"),
  [0, 1, 3, 4, 6]
);

assert.deepEqual(
  getPostseasonGameDayOffsets("world-series"),
  [0, 1, 3, 4, 5, 7, 8]
);

pass("Travel days included between ballpark changes");

const openingSeries =
  bracket.postseason!.series[0];

const divisionSeries = {
  ...openingSeries,
  id: "fixture-division-series",
  round: "division-series" as const,
  bestOf: 5 as const,
  winsRequired: 3,
};

const divisionGames =
  buildPostseasonSeriesSchedule(
    divisionSeries,
    "2027-10-02"
  );

assert.equal(divisionGames.length, 5);

assert.deepEqual(
  divisionGames.map(game => game.date),
  [
    "2027-10-02",
    "2027-10-03",
    "2027-10-05",
    "2027-10-06",
    "2027-10-08",
  ]
);

pass("Complete five-game Division Series schedule generated");

const worldSeries = {
  ...openingSeries,
  id: "fixture-world-series",
  round: "world-series" as const,
  league: null,
  bestOf: 7 as const,
  winsRequired: 4,
  homeFieldTeamId:
    openingSeries.lowerSeedTeamId,
};

const worldGames =
  buildPostseasonSeriesSchedule(
    worldSeries,
    "2027-10-22"
  );

assert.equal(worldGames.length, 7);

assert.deepEqual(
  worldGames.map(game => game.homeTeamId),
  [
    worldSeries.lowerSeedTeamId,
    worldSeries.lowerSeedTeamId,
    worldSeries.higherSeedTeamId,
    worldSeries.higherSeedTeamId,
    worldSeries.higherSeedTeamId,
    worldSeries.lowerSeedTeamId,
    worldSeries.lowerSeedTeamId,
  ]
);

pass("World Series honors designated home-field team independently of seed");

assert.deepEqual(
  worldGames.map(game => game.gameNumber),
  [1, 2, 3, 4, 5, 6, 7]
);

pass("Series games receive sequential game numbers");

assert.equal(
  schedulePostseasonRound(
    scheduled,
    startDate
  ),
  scheduled
);

pass("Repeated scheduling cannot duplicate playoff games");

assert.throws(() =>
  schedulePostseasonRound(
    scheduled,
    "2027-09-29"
  )
);

pass("Conflicting existing postseason dates rejected");

assert.throws(() =>
  schedulePostseasonRound(
    bracket,
    bracket.currentDate
  )
);

assert.throws(() =>
  schedulePostseasonRound(
    bracket,
    "2027-09-25"
  )
);

assert.throws(() =>
  schedulePostseasonRound(
    bracket,
    "2027-09-31"
  )
);

pass("Past and invalid scheduling dates rejected");

assert.throws(() =>
  buildPostseasonSeriesSchedule(
    {
      ...openingSeries,
      homeFieldTeamId: -1,
    },
    startDate
  )
);

assert.throws(() =>
  buildPostseasonSeriesSchedule(
    {
      ...openingSeries,
      bestOf: 7,
    },
    startDate
  )
);

pass("Invalid series participants and formats rejected");

assert.throws(() =>
  schedulePostseasonRound(
    qualified,
    startDate
  )
);

pass("Postseason qualification alone cannot schedule games");

assert.deepEqual(
  scheduled.gameSimulation!.games.filter(
    game => game.gameType === "regular-season"
  ),
  bracket.gameSimulation!.games
);

assert.deepEqual(
  scheduled.gameSimulation!.simulatedStandings,
  bracket.gameSimulation!.simulatedStandings
);

pass("Regular-season schedules and standings preserved");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(scheduled)
  ).postseason,
  postseason
);

pass("Postseason schedules survive save serialization");

assert.deepEqual(scheduled.players, bracket.players);
assert.deepEqual(scheduled.teams, bracket.teams);
assert.deepEqual(bracket, snapshot);

pass("Professional rosters, payroll and original franchise state preserved");

console.log(
  "Potential Wild Card games:",
  playoffGames.length
);

console.log(
  "Potential Division Series games per matchup:",
  divisionGames.length
);

console.log(
  "Potential World Series games:",
  worldGames.length
);

console.log("ALL 18 POSTSEASON SCHEDULING CHECKS PASSED");
