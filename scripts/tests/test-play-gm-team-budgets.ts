import "fake-indexeddb/auto";
import assert from "node:assert/strict";

import {
  saveFranchise,
  getFranchise,
} from "../../src/lib/play-gm/franchiseStorage";

import {
  persistTeamBudgets,
} from "../../src/lib/play-gm/persistTeamBudgets";

import {
  updateFranchiseUniverse,
} from "../../src/lib/play-gm/updateFranchiseUniverse";

import {
  evaluateTeamBudget,
} from "../../src/lib/play-gm/evaluateTeamBudget";

import {
  initializeTeamBudgets,
} from "../../src/lib/play-gm/initializeTeamBudgets";

import type {
  GMTeam,
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

const team: GMTeam = {
  id: 147,
  name: "New York Yankees",
  abbreviation: "NYY",
  playerIds: [],
  payrollMillions: 200,
  payrollKnown: true,
};

const missing = evaluateTeamBudget(team);

assert.equal(missing.budgetMillions, 0);
assert.equal(missing.availablePayrollMillions, 0);
assert.equal(missing.ownershipBudgetKnown, false);

console.log("Missing ownership budget protected: PASS");

const funded: GMTeam = {
  ...team,
  ownershipBudget: {
    season: 2027,
    modelVersion: 1,
    source: "simulated",
    historicalBaselineMillions: 200,
    targetPayrollMillions: 230,
    flexiblePayrollMillions: 253,
    exceptionalPayrollMillions: 276,
  },
};

const initial = evaluateTeamBudget(funded);

assert.equal(initial.ownershipBudgetKnown, true);
assert.equal(initial.budgetMillions, 230);
assert.equal(initial.availablePayrollMillions, 30);
assert.equal(initial.flexibleSpendingMillions, 53);
assert.equal(initial.exceptionalSpendingMillions, 76);

console.log("Ownership spending tiers calculated: PASS");

const smallMarket = evaluateTeamBudget({
  ...funded,
  payrollMillions: 50,
  ownershipBudget: {
    ...funded.ownershipBudget!,
    historicalBaselineMillions: 50,
    targetPayrollMillions: 80,
    flexiblePayrollMillions: 88,
    exceptionalPayrollMillions: 96,
  },
});

assert.equal(smallMarket.budgetMillions, 80);
assert.equal(smallMarket.availablePayrollMillions, 30);

console.log("Small-market ownership budget: PASS");

const afterSigning = evaluateTeamBudget({
  ...funded,
  payrollMillions: 220,
});

assert.equal(afterSigning.budgetMillions, 230);
assert.equal(afterSigning.availablePayrollMillions, 10);

console.log("Fixed ownership target after signing: PASS");

const overBudget = evaluateTeamBudget({
  ...funded,
  payrollMillions: 240,
});

assert.equal(overBudget.availablePayrollMillions, 0);
assert.equal(overBudget.flexibleSpendingMillions, 13);
assert.equal(overBudget.exceptionalSpendingMillions, 36);

console.log("Ownership spending limits enforced: PASS");

const overExceptional = evaluateTeamBudget({
  ...funded,
  payrollMillions: 300,
});

assert.equal(overExceptional.availablePayrollMillions, 0);
assert.equal(overExceptional.flexibleSpendingMillions, 0);
assert.equal(overExceptional.exceptionalSpendingMillions, 0);

console.log("Exceptional spending limit enforced: PASS");

const unknown = evaluateTeamBudget({
  ...funded,
  payrollKnown: false,
});

assert.equal(unknown.availablePayrollMillions, 0);
assert.equal(unknown.flexibleSpendingMillions, 0);
assert.equal(unknown.exceptionalSpendingMillions, 0);

console.log("Unknown payroll protected: PASS");

const invalid = evaluateTeamBudget({
  ...funded,
  ownershipBudget: {
    ...funded.ownershipBudget!,
    targetPayrollMillions: NaN,
  },
});

assert.equal(invalid.ownershipBudgetKnown, false);
assert.equal(invalid.availablePayrollMillions, 0);

console.log("Invalid ownership budget protected: PASS");

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-29T12:00:00Z",
  currentDate: "2026-11-29",
  season: 2027,
  teams: [team],
  players: [],
  transactions: [],
};

const initialized = initializeTeamBudgets(universe);

const initialBudget =
  initialized.teams[0].ownershipBudget;

assert.ok(initialBudget);
assert.equal(initialBudget.season, 2027);
assert.equal(initialBudget.source, "simulated");
assert.ok(initialBudget.targetPayrollMillions > 0);

assert.ok(
  initialBudget.flexiblePayrollMillions >=
  initialBudget.targetPayrollMillions
);

assert.ok(
  initialBudget.exceptionalPayrollMillions >=
  initialBudget.flexiblePayrollMillions
);

assert.equal(
  universe.teams[0].ownershipBudget,
  undefined
);

console.log("Simulated ownership budget initialized: PASS");

const repeated = initializeTeamBudgets({
  ...initialized,
  teams: [{
    ...initialized.teams[0],
    payrollMillions: 220,
  }],
});

assert.deepEqual(
  repeated.teams[0].ownershipBudget,
  initialBudget
);

console.log("Existing ownership budget preserved: PASS");

async function testPersistence() {
  const id = "isolated-team-budget-test";

  const teams: GMTeam[] = Array.from(
    { length: 30 },
    (_, i) => ({
      ...team,
      id: i + 1,
      name: `Test Team ${i + 1}`,
      abbreviation: `T${i + 1}`,
      payrollMillions: 100,
    })
  );

  await saveFranchise({
    id,
    name: "Team Budget Test",
    teamId: 1,
    teamName: "Test Team 1",
    teamAbbreviation: "T1",
    currentDate: universe.currentDate,
    currentSeason: 2027,
    phase: "offseason",
    createdAt: universe.initializedAt,
    updatedAt: universe.initializedAt,
    universe: { ...universe, teams },
  });

  const result = await persistTeamBudgets(id);

  assert.equal(result.initializedCount, 30);

  const saved = await getFranchise(id);

  assert.equal(saved?.universe?.teams.length, 30);

  assert.ok(saved?.universe?.teams.every(team =>
    team.ownershipBudget?.source === "simulated" &&
    team.ownershipBudget.season === 2027 &&
    evaluateTeamBudget(team).ownershipBudgetKnown
  ));

  console.log("All 30 ownership budgets persisted: PASS");

  assert.deepEqual(
    saved?.universe?.players,
    universe.players
  );

  assert.deepEqual(
    saved?.universe?.transactions,
    universe.transactions
  );

  assert.equal(
    saved?.currentDate,
    universe.currentDate
  );

  assert.equal(saved?.currentSeason, 2027);
  assert.equal(saved?.phase, "offseason");

  console.log("Franchise state preserved: PASS");

  const originalBudgets = structuredClone(
    saved!.universe!.teams.map(
      team => team.ownershipBudget
    )
  );

  await updateFranchiseUniverse(id, current => ({
    ...current,
    teams: current.teams.map(team =>
      team.id === 1
        ? { ...team, payrollMillions: 110 }
        : team
    ),
  }));

  const repeated = await persistTeamBudgets(id);

  assert.equal(repeated.initializedCount, 0);

  const updated = await getFranchise(id);
  const updatedTeam = updated?.universe?.teams[0];

  assert.ok(updatedTeam);

  assert.deepEqual(
    updated?.universe?.teams.map(
      team => team.ownershipBudget
    ),
    originalBudgets
  );

  assert.equal(
    evaluateTeamBudget(updatedTeam).availablePayrollMillions,
    Math.max(
      0,
      originalBudgets[0]!.targetPayrollMillions - 110
    )
  );

  console.log("Budgets preserved after payroll increase: PASS");
  console.log("PERSISTENT OWNERSHIP BUDGET TESTS PASS");
}

testPersistence().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
