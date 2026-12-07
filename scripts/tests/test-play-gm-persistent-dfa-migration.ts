import { integrateFranchiseNews } from "../../src/lib/play-gm/integrateFranchiseNews";
import { integratePlayerCareerHistory } from "../../src/lib/play-gm/integratePlayerCareerHistory";
import { initializeLeagueNews } from "../../src/lib/play-gm/manageLeagueNews";
import { isDeepStrictEqual } from "node:util";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";

import {
  saveFranchise,
  getFranchise,
  type FranchiseSave,
} from "../../src/lib/play-gm/franchiseStorage";

import type { GMDFARecord } from "../../src/lib/play-gm/dfaTypes";
import { loadStartingUniverse } from "../../src/lib/play-gm/loadStartingUniverse";
import { migrateFranchiseDFADeadlines } from "../../src/lib/play-gm/migrateFranchiseDFADeadlines";

async function main() {
  console.log("Loading isolated franchise test universe...");

  const { universe, phase } =
    await loadStartingUniverse("2026-11-14");

  const player = universe.players.find(
    entry =>
      entry.organizationId === 147 &&
      entry.onFortyMan
  );

  assert.ok(player);

  universe.currentDate = "2026-12-28";

  player.rosterStatus = "designated-for-assignment";
  player.onFortyMan = false;
  player.onActiveRoster = false;

  const record: GMDFARecord = {
    id: "legacy-dfa-record",
    playerId: player.id,
    teamId: 147,
    designationDate: "2026-12-24",
    resolutionDeadline: "2026-12-31",
    status: "pending",
    waiverStartDate: null,
    waiverDeadline: null,
    resolvedDate: null,
    acquiringTeamId: null,
    salaryMillionsAtDesignation: player.salaryMillions,
  };

  universe.dfaRecords = [record];

  Object.assign(
    universe,
    integrateFranchiseNews(
      initializeLeagueNews(
        integratePlayerCareerHistory(universe)
      )
    )
  );

  assert.ok(universe.playerCareerHistory);
  assert.ok(universe.leagueNews);

  const franchise: FranchiseSave = {
    id: "dfa-migration-test",
    name: "DFA Migration Test",
    teamId: 147,
    teamName: "New York Yankees",
    teamAbbreviation: "NYY",
    currentDate: universe.currentDate,
    currentSeason: universe.season,
    phase,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    revision: 0,
    universe,
  };

  const independent: FranchiseSave = {
    ...structuredClone(franchise),
    id: "independent-dfa-test",
    name: "Independent DFA Test",
  };

  await saveFranchise(franchise);
  await saveFranchise(independent);

  const before = await getFranchise(franchise.id);
  const independentBefore =
    await getFranchise(independent.id);

  assert.ok(before?.universe);
  assert.ok(independentBefore?.universe);

  console.log("Legacy franchises saved in isolated database: PASS");

  const firstRequest =
    migrateFranchiseDFADeadlines(franchise.id);

  const secondRequest =
    migrateFranchiseDFADeadlines(franchise.id);

  const thirdRequest =
    migrateFranchiseDFADeadlines(franchise.id);

  assert.equal(firstRequest, secondRequest);
  assert.equal(secondRequest, thirdRequest);

  console.log("Concurrent requests share one operation: PASS");

  const [migration, second, third] = await Promise.all([
    firstRequest,
    secondRequest,
    thirdRequest,
  ]);

  assert.deepEqual(migration, second);
  assert.deepEqual(second, third);

  console.log("All concurrent requests completed successfully: PASS");

  assert.equal(migration.migrated, true);
  assert.equal(migration.updatedRecords, 1);

  console.log("Persistent deadline migration completed: PASS");

  const saved = await getFranchise(franchise.id);

  assert.ok(saved?.universe);

  assert.equal(
    saved.universe.dfaRecords![0].resolutionDeadline,
    "2027-01-08"
  );

  console.log("Corrected deadline persisted: PASS");

  assert.equal(
    saved.revision,
    (before.revision ?? 0) + 1
  );

  console.log("Franchise revision incremented: PASS");

  const expected = structuredClone(before.universe);

  expected.dfaRecords![0].resolutionDeadline =
    "2027-01-08";

  const actualData = saved.universe as unknown as Record<string, unknown>;
  const expectedData = expected as unknown as Record<string, unknown>;

  const differingFields = [...new Set([
    ...Object.keys(actualData),
    ...Object.keys(expectedData),
  ])].filter(key =>
    !isDeepStrictEqual(actualData[key], expectedData[key])
  );

  if (differingFields.length > 0) {
    console.log("DIFFERING UNIVERSE FIELDS:");

    for (const key of differingFields) {
      const previous = expectedData[key];
      const current = actualData[key];

      console.log(JSON.stringify({
        field: key,
        previousType: typeof previous,
        currentType: typeof current,
        previousSize: JSON.stringify(previous)?.length ?? 0,
        currentSize: JSON.stringify(current)?.length ?? 0,
      }));
    }
  }

  assert.equal(
    differingFields.length,
    0,
    "Unexpected universe changes: " + differingFields.join(", ")
  );

  console.log("All unrelated universe data preserved: PASS");

  assert.equal(saved.teamId, before.teamId);
  assert.equal(saved.currentDate, before.currentDate);
  assert.equal(saved.currentSeason, before.currentSeason);
  assert.equal(saved.phase, before.phase);

  console.log("Franchise identity and progress preserved: PASS");

  const repeated =
    await migrateFranchiseDFADeadlines(franchise.id);

  assert.equal(repeated.migrated, false);
  assert.equal(repeated.updatedRecords, 0);

  console.log("Repeated migration skipped: PASS");

  assert.deepEqual(
    await getFranchise(franchise.id),
    saved
  );

  console.log("Repeated migration avoids unnecessary save: PASS");

  assert.deepEqual(
    await getFranchise(independent.id),
    independentBefore
  );

  console.log("Independent franchise remains unchanged: PASS");

  await assert.rejects(
    () => migrateFranchiseDFADeadlines("missing-franchise"),
    /Franchise universe not found/
  );

  console.log("Missing franchise rejected: PASS");

  await assert.rejects(
    () => migrateFranchiseDFADeadlines(""),
    /Invalid franchise ID/
  );

  console.log("Invalid franchise ID rejected: PASS");

  const uninitialized: FranchiseSave = {
    ...franchise,
    id: "uninitialized-dfa-test",
  };

  delete uninitialized.universe;

  await saveFranchise(uninitialized);

  await assert.rejects(
    () => migrateFranchiseDFADeadlines(uninitialized.id),
    /Franchise universe not found/
  );

  console.log("Uninitialized franchise rejected: PASS");

  console.log("\nPERSISTENT DFA MIGRATION SUMMARY");

  console.table([{
    franchise: saved.name,
    previousDeadline: "2026-12-31",
    correctedDeadline: "2027-01-08",
    previousRevision: before.revision ?? 0,
    currentRevision: saved.revision,
    playersPreserved: saved.universe.players.length,
    repeatedMigration: repeated.migrated,
  }]);

  console.log("\nPERSISTENT DFA MIGRATION TESTS: PASS");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
