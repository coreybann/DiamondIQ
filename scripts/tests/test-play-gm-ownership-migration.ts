import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import {
  saveFranchise,
  getFranchise,
} from "../../src/lib/play-gm/franchiseStorage";
import { persistTeamBudgets } from "../../src/lib/play-gm/persistTeamBudgets";
const teamAbbreviations = [
  "AZ", "ATL", "BAL", "BOS", "CHC", "CWS",
  "CIN", "CLE", "COL", "DET", "HOU", "KC",
  "LAA", "LAD", "MIA", "MIL", "MIN", "NYM",
  "NYY", "ATH", "PHI", "PIT", "SD", "SEA",
  "SF", "STL", "TB", "TEX", "TOR", "WSH",
];

async function main() {
  const id = "ownership-migration-test";

  const universe: GMUniverse = {
    schemaVersion: 1,
    initializedAt: "2026-11-29T00:00:00Z",
    startingDate: "2026-11-29",
    currentDate: "2026-11-29",
    season: 2027,
    players: [],
    transactions: [],
    teams: teamAbbreviations.map(
      (abbreviation, index) => ({
        id: index + 1,
        name: abbreviation,
        abbreviation,
        playerIds: [],
        payrollMillions: 100,
        payrollKnown: true,
        payrollBudgetMillions: 115,
      })
    ),
  };

  const humanTeam = universe.teams.find(
    (team) => team.abbreviation === "NYY"
  )!;

  await saveFranchise({
    id,
    name: "Ownership Migration Test",
    teamId: humanTeam.id,
    teamName: "New York Yankees",
    teamAbbreviation: "NYY",
    currentDate: universe.currentDate,
    currentSeason: 2027,
    phase: "offseason",
    createdAt: universe.initializedAt,
    updatedAt: universe.initializedAt,
    universe,
  });

  const before = (await getFranchise(id))!;

  const result = await persistTeamBudgets(id);

  assert.equal(result.initializedCount, 30);
  console.log("All 30 legacy team budgets migrated: PASS");

  const saved = (await getFranchise(id))!;

  assert.ok(
    saved.universe!.teams.every(
      (team) => team.ownershipBudget?.source === "simulated" &&
      team.ownershipBudget.targetPayrollMillions === 110 &&
      team.ownershipBudget.flexiblePayrollMillions === 120 &&
      team.ownershipBudget.exceptionalPayrollMillions === 130
    )
  );
  console.log("Ownership budgets persisted: PASS");

  assert.equal(saved.currentDate, before.currentDate);
  assert.equal(saved.currentSeason, before.currentSeason);
  assert.equal(saved.teamId, before.teamId);
  assert.equal(saved.phase, before.phase);
  console.log("Franchise progress preserved: PASS");

  assert.deepEqual(
    saved.universe!.players,
    before.universe!.players
  );

  assert.deepEqual(
    saved.universe!.transactions,
    before.universe!.transactions
  );

  assert.deepEqual(
    saved.universe!.teams.map(
      ({ ownershipBudget, ...team }) => team
    ),
    before.universe!.teams
  );
  console.log("Roster and financial data preserved: PASS");

  const repeated = await persistTeamBudgets(id);

  assert.equal(repeated.initializedCount, 0);
  assert.deepEqual(
    await getFranchise(id),
    saved
  );
  console.log("Repeated migration makes no changes: PASS");

  console.log("\nALL OWNERSHIP MIGRATION TESTS PASSED");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
