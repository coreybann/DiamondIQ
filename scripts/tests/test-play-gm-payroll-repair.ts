import assert from "node:assert/strict";
import { repairFranchisePayroll } from "../../src/lib/play-gm/repairFranchisePayroll";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import data from "./fixtures/play-gm/recovered-salaries.json";

const record = data.records[0];

const universe = {
  schemaVersion: 1,
  initializedAt: `${record.eligibleFrom}T00:00:00Z`,
  startingDate: record.eligibleFrom,
  currentDate: record.eligibleFrom,
  season: 2027,
  transactions: [],
  teams: [{
    id: 1,
    name: record.team,
    abbreviation: "TEST",
    playerIds: [record.playerId],
    payrollMillions: 0,
    payrollKnown: false,
  }],
  players: [{
    id: record.playerId,
    name: record.playerName,
    organizationId: 1,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Unknown",
  }],
} as unknown as GMUniverse;

const result = repairFranchisePayroll(universe, data);

assert.equal(result.repairedCount, 1);
assert.equal(
  result.universe.players[0].salaryMillions,
  record.annualPayrollCandidateMillions
);
assert.equal(result.universe.players[0].salaryType, "projected");
console.log("Missing salary repaired: PASS");

assert.equal(
  result.universe.teams[0].payrollMillions,
  record.annualPayrollCandidateMillions
);
assert.equal(result.universe.teams[0].payrollKnown, true);
console.log("Payroll recalculated: PASS");

assert.equal(universe.players[0].salaryMillions, null);
console.log("Original universe unchanged: PASS");

const repeated = repairFranchisePayroll(result.universe, data);
assert.equal(repeated.repairedCount, 0);
console.log("Repeated repair is a no-op: PASS");

for (const salaryType of ["listed", "projected", "simulated"] as const) {
  const existing = structuredClone(universe);
  existing.players[0].salaryMillions = 25;
  existing.players[0].salaryType = salaryType;

  const repaired = repairFranchisePayroll(existing, data);

  assert.equal(repaired.repairedCount, 0);
  assert.equal(repaired.universe.players[0].salaryMillions, 25);

  console.log(`Existing ${salaryType} salary preserved: PASS`);
}

const earlier = structuredClone(universe);
earlier.startingDate = "2026-11-14";
earlier.currentDate = "2026-11-14";

assert.equal(repairFranchisePayroll(earlier, data).repairedCount, 0);
console.log("Earlier franchise timeline protected: PASS");

const advanced = structuredClone(universe);
const nextDate = new Date(record.eligibleFrom);
nextDate.setUTCDate(nextDate.getUTCDate() + 1);
advanced.currentDate = nextDate.toISOString().slice(0, 10);

assert.equal(repairFranchisePayroll(advanced, data).repairedCount, 0);
console.log("Advanced franchise protected: PASS");

const transacted = structuredClone(universe);
transacted.transactions.push(
  {} as GMUniverse["transactions"][number]
);

assert.equal(repairFranchisePayroll(transacted, data).repairedCount, 0);
console.log("Franchise with transactions protected: PASS");

console.log("\nFRANCHISE PAYROLL REPAIR TESTS: PASS");
