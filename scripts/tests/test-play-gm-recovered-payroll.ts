import assert from "node:assert/strict";
import { applySalaries } from "../../src/lib/play-gm/applySalaries";
import { getTeamSalaryRecords } from "../../src/lib/teamPayroll";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import data from "./fixtures/play-gm/recovered-salaries.json";

let recoveredCount = 0;
let listedCount = 0;

for (const record of data.records) {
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

  const listed = getTeamSalaryRecords(
    "TEST",
    2027,
    [record.playerId],
    record.eligibleFrom
  ).find(
    r =>
      r.mlbPlayerId === record.playerId &&
      r.salaryStatus === "salary_listed" &&
      typeof r.salaryMillions === "number" &&
      Number.isFinite(r.salaryMillions) &&
      r.salaryMillions >= 0
  );

  const updated = applySalaries(universe, data);
  const player = updated.players[0];
  const team = updated.teams[0];

  if (listed) {
    assert.equal(player.salaryType, "listed");
    assert.equal(player.salaryMillions, listed.salaryMillions);
    listedCount++;
  } else {
    assert.equal(player.salaryType, "projected");
    assert.equal(
      player.salaryMillions,
      record.annualPayrollCandidateMillions
    );
    recoveredCount++;
  }

  assert.equal(
    team.payrollMillions,
    Number(player.salaryMillions!.toFixed(3))
  );

  assert.equal(team.payrollKnown, true);
  assert.equal(universe.players[0].salaryMillions, null);

  console.log(`PASS: ${record.playerName}`);
}

console.log("\n=== PAYROLL INTEGRATION ===");
console.log("Players tested:", data.records.length);
console.log("Recovered salaries applied:", recoveredCount);
console.log("Listed salaries preserved:", listedCount);
console.log("Payroll calculations: PASS");
console.log("Original universe unchanged: PASS");
console.log("\nRECOVERED PAYROLL INTEGRATION: PASS");
