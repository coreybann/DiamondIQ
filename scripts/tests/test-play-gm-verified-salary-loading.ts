import assert from "node:assert/strict";
import {
  getTeamSalaryRecords,
  getTeamSalaryProjections,
} from "../../src/lib/teamPayroll";

const playerId = 608718;
const rosterIds = [playerId];

const earlier = getTeamSalaryRecords(
  "NYY", 2027, rosterIds, "2026-11-14"
);

assert.ok(
  !earlier.some(
    record =>
      record.mlbPlayerId === playerId &&
      record.salaryStatus === "salary_listed" &&
      record.salaryMillions === 3.75
  )
);
console.log("Earlier franchise salary protection: PASS");

const later = getTeamSalaryRecords(
  "NYY", 2027, rosterIds, "2026-11-28"
);

const salary = later.find(
  record => record.mlbPlayerId === playerId
);

assert.equal(salary?.salaryMillions, 3.75);
assert.equal(salary?.salaryStatus, "salary_listed");
console.log("Later franchise verified salary: PASS");

const current = getTeamSalaryRecords(
  "NYY", 2027, rosterIds
);

assert.equal(
  current.find(
    record => record.mlbPlayerId === playerId
  )?.salaryMillions,
  3.75
);
console.log("Standard payroll page compatibility: PASS");

const projections = getTeamSalaryProjections(
  "NYY", rosterIds, "2026-11-28"
);

assert.ok(
  !projections.some(
    record => record.mlbPlayerId === playerId
  )
);
console.log("Verified salary overrides projections: PASS");

console.log("\nALL VERIFIED SALARY LOADING TESTS PASSED");
