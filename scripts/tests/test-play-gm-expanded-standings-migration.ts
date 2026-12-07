import assert from "node:assert/strict";
import { loadStartingUniverse } from "../../src/lib/play-gm/loadStartingUniverse";
import { migrateHistoricalStandings } from "../../src/lib/play-gm/migrateHistoricalStandings";

async function main() {
  console.log("Loading franchise test universe...");

  const { universe } =
    await loadStartingUniverse("2026-11-14");

  assert.equal(universe.teamStandings?.length, 90);

  const legacy = structuredClone(universe);

  legacy.teamStandings = legacy.teamStandings?.filter(
    entry => entry.season !== 2024
  );

  assert.equal(legacy.teamStandings?.length, 60);

  console.log("Previous 60-record franchise recreated: PASS");

  const before = structuredClone(legacy);

  const migration =
    await migrateHistoricalStandings(legacy);

  assert.equal(migration.migrated, true);

  console.log("Expanded migration detected: PASS");

  assert.equal(migration.addedRecords, 30);

  console.log("Only missing historical records added: PASS");

  assert.equal(
    migration.universe.teamStandings?.length,
    90
  );

  console.log("Historical standings expanded to 90 records: PASS");

  assert.equal(
    migration.universe.teamStandings?.filter(
      entry => entry.season === 2024
    ).length,
    30
  );

  console.log("All 2024 standings restored: PASS");

  assert.deepEqual(
    migration.universe.teamStandings?.filter(
      entry => entry.season !== 2024
    ),
    legacy.teamStandings
  );

  console.log("Existing 2025 and 2026 standings preserved: PASS");

  assert.deepEqual(
    migration.universe.teamStandings,
    universe.teamStandings
  );

  console.log("Historical standings accuracy verified: PASS");

  assert.deepEqual(
    { ...migration.universe, teamStandings: undefined },
    { ...legacy, teamStandings: undefined }
  );

  console.log("All unrelated franchise data preserved: PASS");

  assert.deepEqual(legacy, before);

  console.log("Original franchise universe unchanged: PASS");

  const repeated = await migrateHistoricalStandings(
    migration.universe
  );

  assert.equal(repeated.migrated, false);
  assert.equal(repeated.addedRecords, 0);

  console.log("Repeated migration safely skipped: PASS");

  console.log("\nEXPANDED STANDINGS MIGRATION TESTS: PASS");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
