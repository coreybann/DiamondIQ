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

import { loadStartingUniverse } from "../../src/lib/play-gm/loadStartingUniverse";
import { migrateFranchiseHistoricalStandings } from "../../src/lib/play-gm/migrateFranchiseHistoricalStandings";

async function main() {
  console.log("Loading isolated franchise test universe...");

  const { universe, phase } =
    await loadStartingUniverse("2026-11-14");

  const expectedStandings = structuredClone(
    universe.teamStandings
  );

  delete universe.teamStandings;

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
    id: "standings-migration-test",
    name: "Standings Migration Test",
    teamId: 147,
    teamName: "New York Yankees",
    teamAbbreviation: "NYY",
    currentDate: universe.currentDate,
    currentSeason: universe.season,
    phase,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    universe,
  };

  await saveFranchise(franchise);

  const before = await getFranchise(franchise.id);

  assert.ok(before?.universe);
  assert.equal(before.universe.teamStandings, undefined);

  console.log("Legacy franchise saved in isolated database: PASS");

  const firstRequest =
    migrateFranchiseHistoricalStandings(franchise.id);

  const secondRequest =
    migrateFranchiseHistoricalStandings(franchise.id);

  const thirdRequest =
    migrateFranchiseHistoricalStandings(franchise.id);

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
  assert.equal(migration.addedRecords, 90);

  console.log("Persistent migration completed: PASS");

  const saved = await getFranchise(franchise.id);

  assert.ok(saved?.universe);

  assert.equal(saved.universe.teamStandings?.length, 90);

  console.log("Historical standings persisted: PASS");

  assert.deepEqual(
    saved.universe.teamStandings,
    expectedStandings
  );

  console.log("Persisted standings accuracy verified: PASS");

  const preserved = structuredClone(saved.universe);

  delete preserved.teamStandings;

  const actualData = preserved as unknown as Record<string, unknown>;
  const expectedData = before.universe as unknown as Record<string, unknown>;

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

  assert.equal(
    saved.revision,
    (before.revision ?? 0) + 1
  );

  console.log("Franchise revision incremented: PASS");

  const repeated =
    await migrateFranchiseHistoricalStandings(franchise.id);

  assert.equal(repeated.migrated, false);
  assert.equal(repeated.addedRecords, 0);

  console.log("Repeated migration skipped: PASS");

  const unchanged = await getFranchise(franchise.id);

  assert.deepEqual(unchanged, saved);

  console.log("Repeated migration avoids unnecessary save: PASS");

  await assert.rejects(
    () => migrateFranchiseHistoricalStandings("missing-franchise"),
    /Franchise save does not exist/
  );

  console.log("Missing franchise rejected: PASS");

  await assert.rejects(
    () => migrateFranchiseHistoricalStandings(""),
    /Franchise ID is required/
  );

  console.log("Invalid franchise ID rejected: PASS");

  const uninitialized: FranchiseSave = {
    ...franchise,
    id: "uninitialized-standings-test",
  };

  delete uninitialized.universe;

  await saveFranchise(uninitialized);

  await assert.rejects(
    () => migrateFranchiseHistoricalStandings(
      uninitialized.id
    ),
    /does not have an initialized universe/
  );

  console.log("Uninitialized franchise rejected: PASS");

  console.log("\nPERSISTENT MIGRATION SUMMARY");

  console.table([{
    franchise: saved.name,
    historicalRecords: saved.universe.teamStandings?.length,
    playersPreserved: saved.universe.players.length,
    previousRevision: before.revision ?? 0,
    currentRevision: saved.revision,
    repeatedMigration: repeated.migrated,
  }]);

  console.log(
    "\nPERSISTENT STANDINGS MIGRATION TESTS: PASS"
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
