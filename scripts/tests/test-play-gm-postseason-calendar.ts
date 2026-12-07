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

const snapshot = structuredClone(bracket);

assert.deepEqual(
  POSTSEASON_ROUND_ORDER,
  [
    "wild-card",
    "division-series",
    "championship-series",
    "world-series",
  ]
);

pass("All four postseason rounds ordered correctly");

assert.equal(
  getNextPostseasonRound("wild-card"),
  "division-series"
);

assert.equal(
  getNextPostseasonRound("division-series"),
  "championship-series"
);

assert.equal(
  getNextPostseasonRound("championship-series"),
  "world-series"
);

assert.equal(
  getNextPostseasonRound("world-series"),
  null
);

pass("Postseason progression ends after World Series");

assert.equal(
  addPostseasonCalendarDays("2027-09-30", 2),
  "2027-10-02"
);

assert.equal(
  addPostseasonCalendarDays("2027-10-31", 1),
  "2027-11-01"
);

pass("Calendar arithmetic handles month boundaries");

assert.throws(() =>
  addPostseasonCalendarDays("2027-02-30", 1)
);

assert.throws(() =>
  addPostseasonCalendarDays("2027-09-26", -1)
);

pass("Invalid calendar inputs rejected");

assert.equal(
  getPostseasonRoundStartDate(
    bracket,
    "wild-card"
  ),
  "2027-09-28"
);

pass("Wild Card Series begins after regular-season rest day");

const scheduled =
  coordinatePostseasonCalendar(bracket);

assert.equal(
  scheduled.gameSimulation!.games.filter(
    game => game.gameType === "postseason"
  ).length,
  12
);

pass("Calendar coordinator schedules complete opening round");

assert.ok(
  scheduled.postseason!.series.every(
    item => item.startDate === "2027-09-28"
  )
);

pass("All opening series share coordinated start date");

assert.equal(
  coordinatePostseasonCalendar(scheduled),
  scheduled
);

pass("Repeated calendar coordination is idempotent");

const delayed = {
  ...bracket,
  currentDate: "2027-09-30",
};

assert.equal(
  getPostseasonRoundStartDate(
    delayed,
    "wild-card"
  ),
  "2027-10-01"
);

pass("Delayed initialization never schedules games in the past");

assert.equal(
  coordinatePostseasonCalendar(universe),
  universe
);

assert.equal(
  coordinatePostseasonCalendar(qualified),
  qualified
);

pass("Inactive postseason states remain unchanged");

assert.throws(() =>
  getPostseasonRoundStartDate(
    bracket,
    "division-series"
  )
);

pass("Noncurrent postseason rounds cannot be scheduled");

const opening = bracket.postseason!.series;

const divisionSeries = opening.map(item => ({
  ...item,
  id: item.id + "-division",
  round: "division-series" as const,
  bestOf: 5 as const,
  winsRequired: 3,
}));

const premature: GMUniverse = {
  ...bracket,
  postseason: {
    ...bracket.postseason!,
    currentRound: "division-series",
    series: [
      ...opening,
      ...divisionSeries,
    ],
  },
};

assert.throws(() =>
  coordinatePostseasonCalendar(premature)
);

pass("Unfinished Wild Card round blocks Division Series scheduling");

const completedOpening =
  scheduled.postseason!.series.map(item => ({
    ...item,
    status: "completed" as const,
    higherSeedWins: 2,
    winnerTeamId: item.higherSeedTeamId,
    loserTeamId: item.lowerSeedTeamId,
    completedDate: "2027-09-29",
    completedGameIds: item.gameIds.slice(0, 2),
  }));

const completedGames =
  scheduled.gameSimulation!.games.map(game => {
    if (game.gameType !== "postseason") {
      return game;
    }

    if (game.gameNumber === 3) {
      return {
        ...game,
        status: "cancelled" as const,
      };
    }

    return {
      ...game,
      status: "completed" as const,
      result: {
        homeRuns: 5,
        awayRuns: 2,
        innings: 9,
        winningTeamId: game.homeTeamId,
        losingTeamId: game.awayTeamId,
        completedDate: game.date,
      },
    };
  });

const nextSeries = completedOpening.map(item => {
  const path = getWildCardBracketPath(
    qualifiers,
    item
  );

  return {
    ...item,
    id: item.id + "-division",
    round: "division-series" as const,
    higherSeedTeamId: path.opponentTeamId,
    lowerSeedTeamId: item.winnerTeamId,
    homeFieldTeamId: path.opponentTeamId,
    bestOf: 5 as const,
    winsRequired: 3,
    higherSeedWins: 0,
    lowerSeedWins: 0,
    gameIds: [],
    completedGameIds: [],
    status: "scheduled" as const,
    winnerTeamId: null,
    loserTeamId: null,
    startDate: null,
    completedDate: null,
  };
});

const divisionReady: GMUniverse = {
  ...scheduled,
  currentDate: "2027-09-29",
  postseason: {
    ...scheduled.postseason!,
    currentRound: "division-series",
    series: [
      ...completedOpening,
      ...nextSeries,
    ],
  },
  gameSimulation: {
    ...scheduled.gameSimulation!,
    games: completedGames,
  },
};

assert.equal(
  getPostseasonRoundStartDate(
    divisionReady,
    "division-series"
  ),
  "2027-10-01"
);

pass("Next round begins after previous round rest day");

const divisionScheduled =
  coordinatePostseasonCalendar(divisionReady);

assert.equal(
  divisionScheduled.gameSimulation!.games.length -
    divisionReady.gameSimulation!.games.length,
  20
);

pass("Twenty potential Division Series games scheduled");

assert.deepEqual(
  divisionScheduled.postseason!.series.filter(
    item => item.round === "wild-card"
  ),
  completedOpening
);

pass("Completed playoff series remain unchanged");

const unresolved: GMUniverse = {
  ...divisionReady,
  gameSimulation: {
    ...divisionReady.gameSimulation!,
    games: completedGames.map(game =>
      game.gameType === "postseason" &&
      game.gameNumber === 3
        ? {
            ...game,
            status: "scheduled" as const,
          }
        : game
    ),
  },
};

assert.throws(() =>
  coordinatePostseasonCalendar(unresolved)
);

pass("Unresolved conditional games block next round");

assert.deepEqual(bracket, snapshot);

assert.deepEqual(
  divisionScheduled.gameSimulation!.simulatedStandings,
  universe.gameSimulation!.simulatedStandings
);

pass("Original franchise and regular-season standings preserved");

console.log(
  "Wild Card start:",
  scheduled.postseason!.series[0].startDate
);

console.log(
  "Division Series start:",
  divisionScheduled.postseason!.series.find(
    item => item.round === "division-series"
  )!.startDate
);

console.log("ALL 17 POSTSEASON CALENDAR CHECKS PASSED");
