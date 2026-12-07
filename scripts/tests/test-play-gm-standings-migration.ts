import assert from "node:assert/strict";
import { loadStartingUniverse } from "../../src/lib/play-gm/loadStartingUniverse";
import { migrateHistoricalStandings } from "../../src/lib/play-gm/migrateHistoricalStandings";

async function main() {
  console.log("Loading franchise test universe...");

  const { universe } =
    await loadStartingUniverse("2026-11-14");

  const legacy = structuredClone(universe);

  delete legacy.teamStandings;

  const before = structuredClone(legacy);

  const migrated = await migrateHistoricalStandings(legacy);

  assert.equal(migrated.migrated, true);

  console.log("Legacy franchise migration detected: PASS");

  assert.equal(migrated.addedRecords, 90);
  assert.equal(migrated.universe.teamStandings?.length, 90);

  console.log("Missing historical standings restored: PASS");

  assert.deepEqual(
    migrated.universe.teamStandings,
    universe.teamStandings
  );

  console.log("Historical standings accuracy preserved: PASS");

  assert.deepEqual(
    migrated.universe.teams,
    legacy.teams
  );

  console.log("Organization data preserved: PASS");

  assert.deepEqual(
    migrated.universe.players,
    legacy.players
  );

  console.log("Player and roster data preserved: PASS");

  assert.deepEqual(
    migrated.universe.transactions,
    legacy.transactions
  );

  console.log("Transaction history preserved: PASS");

  assert.deepEqual(
    migrated.universe.freeAgentCandidates,
    legacy.freeAgentCandidates
  );

  console.log("Free-agent data preserved: PASS");

  assert.deepEqual(
    migrated.universe.contractOffers,
    legacy.contractOffers
  );

  console.log("Contract offers preserved: PASS");

  assert.equal(
    migrated.universe.currentDate,
    legacy.currentDate
  );

  assert.equal(
    migrated.universe.season,
    legacy.season
  );

  console.log("Franchise calendar preserved: PASS");

  const repeated = await migrateHistoricalStandings(
    migrated.universe
  );

  assert.equal(repeated.migrated, false);
  assert.equal(repeated.addedRecords, 0);
  assert.equal(repeated.universe, migrated.universe);

  console.log("Repeated migration safely skipped: PASS");

  const partial = structuredClone(universe);

  partial.teamStandings = partial.teamStandings!.filter(
    entry => entry.season === 2026
  );

  const partialMigration =
    await migrateHistoricalStandings(partial);

  assert.equal(partialMigration.migrated, true);
  assert.equal(partialMigration.addedRecords, 60);
  assert.equal(
    partialMigration.universe.teamStandings?.length,
    90
  );

  console.log("Missing historical season restored independently: PASS");

  const advanced = structuredClone(legacy);

  advanced.season = 2028;
  advanced.currentDate = "2027-11-14";

  advanced.teamStandings = advanced.teams.map(
    team => ({
      teamId: team.id,
      season: 2027,
      wins: 81,
      losses: 81,
    })
  );

  const advancedBefore = structuredClone(advanced);

  const advancedMigration =
    await migrateHistoricalStandings(advanced);

  assert.equal(advancedMigration.addedRecords, 90);
  assert.equal(
    advancedMigration.universe.teamStandings?.length,
    120
  );

  assert.deepEqual(
    advancedMigration.universe.teamStandings!.filter(
      entry => entry.season === 2027
    ).sort((a, b) => a.teamId - b.teamId),
    [...advancedBefore.teamStandings!].sort(
      (a, b) => a.teamId - b.teamId
    )
  );

  console.log("Advanced franchise simulated standings preserved: PASS");

  assert.equal(
    advancedMigration.universe.season,
    2028
  );

  assert.equal(
    advancedMigration.universe.currentDate,
    "2027-11-14"
  );

  console.log("Advanced franchise progress preserved: PASS");

  assert.ok(
    advancedMigration.universe.teamStandings!.every(
      entry => entry.season < 2028
    )
  );

  console.log("Future real-world standings excluded: PASS");

  assert.deepEqual(legacy, before);
  assert.deepEqual(advanced, advancedBefore);

  console.log("Original universes unchanged: PASS");

  console.log(
    "\nHISTORICAL STANDINGS MIGRATION TESTS: PASS"
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
