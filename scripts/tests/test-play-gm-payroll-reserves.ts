import assert from "node:assert/strict";
import { estimatePlayerSalaryReserve } from "../../src/lib/play-gm/estimatePlayerSalaryReserve";
import { estimateUnknownPayrollReserve } from "../../src/lib/play-gm/estimateUnknownPayrollReserve";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const cases = [
  [21, 0.78],
  [24, 0.78],
  [25, 3],
  [27, 3],
  [28, 8],
  [30, 8],
  [31, 10],
  [40, 10],
  [null, 5],
  [NaN, 5],
] as const;

for (const [age, expected] of cases) {
  assert.equal(
    estimatePlayerSalaryReserve(age).reserveMillions,
    expected
  );
}

console.log("Age-based reserve calculations: PASS");

const universe = {
  teams: [{
    id: 147,
    playerIds: [1, 2, 3, 4, 5],
    payrollMillions: 25,
    payrollKnown: false,
  }],
  players: [
    {
      id: 1,
      name: "Known Salary",
      age: 30,
      organizationId: 147,
      onFortyMan: true,
      salaryMillions: 25,
      salaryType: "listed",
    },
    {
      id: 2,
      name: "Young Player",
      age: 22,
      organizationId: 147,
      onFortyMan: true,
      salaryMillions: null,
      salaryType: "unknown",
    },
    {
      id: 3,
      name: "Veteran Player",
      age: 34,
      organizationId: 147,
      onFortyMan: true,
      salaryMillions: null,
      salaryType: "unknown",
    },
    {
      id: 4,
      name: "Unknown Experience",
      age: null,
      organizationId: 147,
      onFortyMan: true,
      salaryMillions: null,
      salaryType: "unknown",
    },
    {
      id: 5,
      name: "Minor League Player",
      age: 20,
      organizationId: 147,
      onFortyMan: false,
      salaryMillions: null,
      salaryType: "unknown",
    },
  ],
} as unknown as GMUniverse;

const before = structuredClone(universe);

const result = estimateUnknownPayrollReserve(
  universe, 147
);

assert.equal(result.knownPayrollMillions, 25);
assert.equal(result.knownSalaryCount, 1);
console.log("Known salary accounting: PASS");

assert.equal(result.unknownSalaryCount, 3);
assert.equal(result.reserveMillions, 15.78);
console.log("Differentiated reserve total: PASS");

assert.equal(result.estimatedPayrollMillions, 40.78);
console.log("Estimated payroll calculation: PASS");

assert.equal(result.salaryCoveragePercent, 25);
console.log("Salary coverage calculation: PASS");

assert.ok(
  !result.unknownPlayers.some(p => p.playerId === 5)
);
console.log("Non-40-man players excluded: PASS");

assert.equal(result.provisional, true);
console.log("Provisional classification: PASS");

assert.deepEqual(universe, before);
console.log("Original universe unchanged: PASS");

assert.throws(() =>
  estimateUnknownPayrollReserve(universe, -1)
);
console.log("Invalid team rejected: PASS");

console.log("\nPAYROLL RESERVE TESTS: PASS");
