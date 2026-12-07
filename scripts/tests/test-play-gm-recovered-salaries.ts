import assert from "node:assert/strict";
import { getRecoveredSalary } from "../../src/lib/play-gm/getRecoveredSalary";
import data from "./fixtures/play-gm/recovered-salaries.json";

for (const record of data.records) {
  const lookup = (
    id = record.playerId,
    name = record.playerName,
    team = record.team,
    season = 2027,
    date = record.eligibleFrom
  ) => getRecoveredSalary(id, name, team, season, date, data);

  const salary = lookup();

  assert.ok(salary, record.playerName);
  assert.equal(
    salary.salaryMillions,
    record.annualPayrollCandidateMillions
  );
  assert.equal(salary.salaryType, "projected");
  assert.equal(salary.salaryBasis, record.salaryBasis);

  assert.equal(lookup(-1), null);
  assert.equal(lookup(record.playerId, "Wrong Player"), null);

  assert.equal(
    lookup(record.playerId, record.playerName, "Wrong Team"),
    null
  );

  assert.equal(
    lookup(record.playerId, record.playerName, record.team, 2028),
    null
  );

  const previous = new Date(record.eligibleFrom);
  previous.setUTCDate(previous.getUTCDate() - 1);

  assert.equal(
    lookup(
      record.playerId,
      record.playerName,
      record.team,
      2027,
      previous.toISOString().slice(0, 10)
    ),
    null
  );

  assert.equal(
    lookup(
      record.playerId,
      record.playerName,
      record.team,
      2027,
      "2026-02-30"
    ),
    null
  );
}

console.log(`All ${data.records.length} synthetic salary lookups: PASS`);
console.log("Salary classification: PASS");
console.log("Player identity protection: PASS");
console.log("Team matching protection: PASS");
console.log("Season protection: PASS");
console.log("Franchise timeline protection: PASS");
console.log("Invalid date rejection: PASS");

console.log("\nRECOVERED SALARY TESTS: PASS");
