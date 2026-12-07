import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import {
  initializeOwnershipBudgets,
  type OwnershipPayrollHistory,
} from "../../src/lib/play-gm/initializeOwnershipBudgets";

const data = JSON.parse(
  readFileSync(
    "src/lib/play-gm/local-data/ownership-payroll-history.json",
    "utf8"
  )
) as {
  teams: OwnershipPayrollHistory;
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-29T00:00:00Z",
  currentDate: "2026-11-29",
  season: 2027,
  players: [],
  transactions: [],
  teams: Object.keys(data.teams).map(
    (abbreviation, index) => ({
      id: index + 1,
      name: abbreviation,
      abbreviation,
      playerIds: [],
      payrollMillions: 100,
      payrollKnown: true,
    })
  ),
};

const initialized = initializeOwnershipBudgets(
  universe,
  data.teams
);

assert.equal(
  initialized.teams.filter(
    (team) => team.ownershipBudget
  ).length,
  30
);
console.log("All 30 ownership budgets initialized: PASS");

assert.ok(
  universe.teams.every(
    (team) => !team.ownershipBudget
  )
);
console.log("Original universe unchanged: PASS");

const yankees = initialized.teams.find(
  (team) => team.abbreviation === "NYY"
)!;

assert.equal(
  yankees.ownershipBudget?.targetPayrollMillions,
  303.15
);
console.log("Yankees ownership profile: PASS");

assert.deepEqual(
  initializeOwnershipBudgets(initialized, data.teams),
  initialized
);
console.log("Existing budgets preserved: PASS");

const changed = {
  ...initialized,
  teams: initialized.teams.map((team) => ({
    ...team,
    payrollMillions: team.payrollMillions + 25,
  })),
};

const updated = initializeOwnershipBudgets(
  changed,
  data.teams
);

assert.deepEqual(
  updated.teams.map((team) => team.ownershipBudget),
  initialized.teams.map((team) => team.ownershipBudget)
);
console.log("Budgets independent of payroll changes: PASS");

assert.throws(() =>
  initializeOwnershipBudgets(universe, {})
);
console.log("Missing ownership history rejected: PASS");

assert.throws(() =>
  initializeOwnershipBudgets(
    { ...universe, season: 2026 },
    data.teams
  )
);
console.log("Incorrect historical season rejected: PASS");

console.log("\nALL OWNERSHIP INITIALIZATION TESTS PASSED");
