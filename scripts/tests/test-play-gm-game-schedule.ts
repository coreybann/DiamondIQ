import assert from "node:assert/strict";
import type { GMUniverse, GMTeam } from "../../src/lib/play-gm/universeTypes";
import { loadGameSchedule } from "../../src/lib/play-gm/loadGameSchedule";
import { initializeGameSimulation } from "../../src/lib/play-gm/initializeGameSimulation";

async function main() {
  const season = 2027;

  const response = await fetch(
    "https://statsapi.mlb.com/api/v1/teams?sportId=1&season=" +
    season
  );

  assert.equal(response.ok, true);

  const data = await response.json();

  const teams: GMTeam[] = data.teams.map(
    (team: {
      id: number;
      name: string;
      abbreviation: string;
    }) => ({
      id: team.id,
      name: team.name,
      abbreviation: team.abbreviation,
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: false,
    })
  );

  assert.equal(teams.length, 30);
  console.log("30 MLB organizations loaded: PASS");

  const games = await loadGameSchedule(
    season,
    teams.map(team => team.id)
  );

  const regular = games.filter(
    game => game.gameType === "regular-season"
  );

  const spring = games.filter(
    game => game.gameType === "spring-training"
  );

  console.log("Regular-season games:", regular.length);
  console.log("Spring Training games:", spring.length);

  assert.equal(regular.length, 2430);
  console.log("Complete regular-season schedule: PASS");

  const universe: GMUniverse = {
    schemaVersion: 1,
    initializedAt: "2026-12-05T00:00:00Z",
    currentDate: "2026-12-05",
    season,
    teams,
    players: [],
    transactions: [],
  };

  const original = structuredClone(universe);

  const initialized = initializeGameSimulation(
    universe,
    games
  );

  assert.equal(
    initialized.gameSimulation?.games.length,
    games.length
  );

  console.log("Persistent schedule initialization: PASS");

  assert.equal(
    initializeGameSimulation(initialized, games),
    initialized
  );

  console.log("Duplicate initialization prevented: PASS");

  assert.throws(() =>
    initializeGameSimulation(
      universe,
      [...games, games[0]]
    )
  );

  console.log("Duplicate game rejected: PASS");

  assert.throws(() =>
    initializeGameSimulation(
      universe,
      games.filter(game => game.id !== regular[0].id)
    )
  );

  console.log("Incomplete schedule rejected: PASS");

  assert.throws(() =>
    initializeGameSimulation(
      universe,
      [
        {
          ...games[0],
          awayTeamId: games[0].homeTeamId,
        },
        ...games.slice(1),
      ]
    )
  );

  console.log("Invalid matchup rejected: PASS");

  assert.deepEqual(universe, original);
  console.log("Original universe unchanged: PASS");

  assert.notEqual(
    initialized.gameSimulation?.games[0],
    games[0]
  );

  console.log("Independent schedule storage: PASS");

  const yankees = regular.filter(
    game =>
      game.homeTeamId === 147 ||
      game.awayTeamId === 147
  );

  assert.equal(yankees.length, 162);

  console.log("Yankees schedule: 162 games");
  console.log("Yankees Opening Day:", yankees[0].date);
  console.log("Yankees final game:", yankees.at(-1)?.date);

  console.log("ALL GAME SCHEDULE CHECKS PASSED");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
