import {
  integrateFranchisePostseason,
} from "../../src/lib/play-gm/integrateFranchisePostseason";

import {
  calculatePostseasonStatistics,
} from "../../src/lib/play-gm/calculatePostseasonStatistics";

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


const integrationSnapshot =
  structuredClone(universe);

const withoutSimulation: GMUniverse = {
  ...universe,
  gameSimulation: undefined,
};

assert.equal(
  integrateFranchisePostseason(
    withoutSimulation
  ).universe,
  withoutSimulation
);

pass("Franchises without game simulation remain unchanged");

const unfinishedRegularSeason: GMUniverse = {
  ...universe,
  gameSimulation: {
    ...universe.gameSimulation!,
    games: universe.gameSimulation!.games.map(
      (game, index) =>
        index === 0
          ? {
              ...game,
              status: "scheduled" as const,
              result: null,
            }
          : game
    ),
  },
};

assert.equal(
  integrateFranchisePostseason(
    unfinishedRegularSeason
  ).universe,
  unfinishedRegularSeason
);

pass("Incomplete regular season does not trigger postseason");

const initialized =
  integrateFranchisePostseason(universe);

assert.equal(initialized.summary.qualified, true);

assert.equal(
  initialized.universe.postseason!.qualifiers.length,
  12
);

pass("Completed regular season automatically qualifies playoff teams");

assert.equal(
  initialized.universe.postseason!.currentRound,
  "wild-card"
);

assert.equal(
  initialized.universe.postseason!.series.length,
  4
);

pass("Opening playoff bracket created automatically");

assert.equal(
  initialized.summary.gamesScheduled,
  12
);

pass("Wild Card games scheduled automatically");

const repeated =
  integrateFranchisePostseason(
    initialized.universe
  );

assert.equal(
  repeated.universe,
  initialized.universe
);

assert.equal(repeated.summary.gamesScheduled, 0);

pass("Repeated daily integration cannot duplicate schedules");

let current = initialized.universe;

let processedTotal = 0;
let resolvedTotal = 0;
let cancelledTotal = 0;
let advancedTotal = 0;
let scheduledTotal =
  initialized.summary.gamesScheduled;

let championshipCompleted = false;

let iterations = 0;

while (
  current.postseason!.status !== "completed"
) {
  iterations++;

  assert.ok(
    iterations <= 40,
    "Postseason progression failed to terminate"
  );

  const nextDate = current.gameSimulation!.games
    .filter(
      game =>
        game.gameType === "postseason" &&
        game.status === "scheduled"
    )
    .map(game => game.date)
    .sort()[0];

  assert.ok(nextDate);

  const todaysGames =
    current.gameSimulation!.games.filter(
      game =>
        game.gameType === "postseason" &&
        game.status === "scheduled" &&
        game.date === nextDate
    );

  for (const game of todaysGames) {
    const item =
      current.postseason!.series.find(
        series => series.gameIds.includes(game.id)
      )!;

    current = completeGame(
      current,
      game.id,
      game.homeTeamId === item.higherSeedTeamId
    );
  }

  const result =
    integrateFranchisePostseason(current);

  current = result.universe;

  processedTotal += result.summary.gamesProcessed;
  resolvedTotal += result.summary.seriesResolved;
  cancelledTotal += result.summary.gamesCancelled;
  advancedTotal += result.summary.roundsAdvanced;
  scheduledTotal += result.summary.gamesScheduled;

  championshipCompleted =
    championshipCompleted ||
    result.summary.championshipCompleted;

  assert.equal(
    result.summary.gamesProcessed,
    todaysGames.length
  );

  const repeat =
    integrateFranchisePostseason(current);

  assert.equal(repeat.summary.gamesProcessed, 0);
  assert.equal(repeat.summary.gamesScheduled, 0);
  assert.equal(repeat.summary.seriesResolved, 0);
}

pass("Completed daily games automatically update playoff series");

assert.equal(resolvedTotal, 11);

pass("All eleven playoff series resolve automatically");

assert.equal(advancedTotal, 3);

pass("All three postseason round transitions occur automatically");

assert.equal(scheduledTotal, 53);

pass("All four rounds generate their complete potential schedules");

assert.equal(processedTotal, 32);

pass("Only necessary postseason games are played");

assert.equal(cancelledTotal, 21);

pass("All unnecessary conditional games cancelled automatically");

assert.equal(championshipCompleted, true);

assert.equal(
  current.postseason!.status,
  "completed"
);

pass("World Series completion automatically finalizes postseason");

assert.ok(
  current.postseason!.worldSeriesChampionTeamId
);

assert.ok(
  current.postseason!.worldSeriesRunnerUpTeamId
);

assert.ok(
  current.postseason!.americanLeagueChampionTeamId
);

assert.ok(
  current.postseason!.nationalLeagueChampionTeamId
);

pass("League champions World champion and runner-up recorded");

assert.equal(
  current.postseason!.processedGameIds.length,
  processedTotal
);

pass("Postseason result history matches automatic processing totals");

const stats =
  calculatePostseasonStatistics(current);

assert.equal(stats.length, 12);
assert.equal(stats[0].postseasonFinish, 1);

assert.equal(
  stats[0].teamId,
  current.postseason!.worldSeriesChampionTeamId
);

pass("Automatically completed postseason supports final statistics");

assert.equal(
  integrateFranchisePostseason(current).universe,
  current
);

pass("Completed postseason remains stable on future calendar processing");

assert.deepEqual(
  current.gameSimulation!.simulatedStandings,
  universe.gameSimulation!.simulatedStandings
);

assert.deepEqual(current.teams, universe.teams);
assert.deepEqual(current.players, universe.players);
assert.deepEqual(universe, integrationSnapshot);

pass("Regular-season standings rosters payroll and original state preserved");

assert.deepEqual(
  JSON.parse(JSON.stringify(current)).postseason,
  current.postseason
);

pass("Automatically completed postseason survives save serialization");

console.log();
console.log("Postseason games scheduled:", scheduledTotal);
console.log("Postseason games played:", processedTotal);
console.log("Postseason games cancelled:", cancelledTotal);
console.log("Series completed:", resolvedTotal);
console.log("Rounds advanced:", advancedTotal);
console.log(
  "World Series champion:",
  current.postseason!.worldSeriesChampionTeamId
);
console.log("ALL 19 POSTSEASON INTEGRATION CHECKS PASSED");
