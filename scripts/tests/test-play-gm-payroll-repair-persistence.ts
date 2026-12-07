import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import {
  getFranchise,
  saveFranchise,
} from "../../src/lib/play-gm/franchiseStorage";
import { persistFranchisePayrollRepair } from "../../src/lib/play-gm/persistFranchisePayrollRepair";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import data from "./fixtures/play-gm/recovered-salaries.json";

async function main() {
  const record = data.records[0];
  const date = record.eligibleFrom;
  const timestamp = `${date}T00:00:00Z`;

  const universe = {
    schemaVersion: 1,
    initializedAt: timestamp,
    startingDate: date,
    currentDate: date,
    season: 2027,
    transactions: [],
    teams: Array.from({ length: 30 }, (_, i) => ({
      id: i + 1,
      name: i === 0 ? record.team : `Test Team ${i + 1}`,
      abbreviation: `T${i + 1}`,
      playerIds: i === 0 ? [record.playerId] : [],
      payrollMillions: 0,
      payrollKnown: i !== 0,
    })),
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

  const id = "test-payroll-repair";

  await saveFranchise({
    id,
    name: "Payroll Repair Test",
    teamId: 1,
    teamName: record.team,
    teamAbbreviation: "T1",
    currentDate: date,
    currentSeason: 2027,
    phase: "offseason",
    createdAt: timestamp,
    updatedAt: timestamp,
    universe,
  });

  const before = await getFranchise(id);
  assert.ok(before?.universe);

  const result = await persistFranchisePayrollRepair(id, data);
  assert.equal(result.repairedCount, 1);
  console.log("Payroll repair completed: PASS");

  const saved = await getFranchise(id);
  assert.ok(saved?.universe);

  assert.equal(
    saved.universe.players[0].salaryMillions,
    record.annualPayrollCandidateMillions
  );
  console.log("Repaired salary persisted: PASS");

  assert.equal(
    saved.universe.teams[0].payrollMillions,
    record.annualPayrollCandidateMillions
  );
  assert.equal(saved.universe.teams[0].payrollKnown, true);
  console.log("Updated payroll persisted: PASS");

  assert.equal(saved.currentDate, before.currentDate);
  assert.equal(saved.currentSeason, before.currentSeason);
  assert.equal(saved.phase, before.phase);
  assert.deepEqual(
    saved.universe.transactions,
    before.universe.transactions
  );
  console.log("Franchise progress preserved: PASS");

  assert.deepEqual(
    saved.universe.teams.map(t => t.playerIds),
    before.universe.teams.map(t => t.playerIds)
  );
  console.log("Roster ownership preserved: PASS");

  const revision = saved.revision;
  const repeated = await persistFranchisePayrollRepair(id, data);

  assert.equal(repeated.repairedCount, 0);

  const unchanged = await getFranchise(id);
  assert.equal(unchanged?.revision, revision);
  console.log("Repeated repair avoids database writes: PASS");

  console.log("\nPAYROLL REPAIR PERSISTENCE: PASS");
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
