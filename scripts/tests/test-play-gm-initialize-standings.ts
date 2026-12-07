import assert from "node:assert/strict";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";
import { initializeHistoricalStandings } from "../../src/lib/play-gm/initializeHistoricalStandings";
import { loadHistoricalWaiverStandings } from "../../src/lib/play-gm/loadHistoricalWaiverStandings";

async function main() {
  const historical = await loadHistoricalWaiverStandings(2026);

  const universe: GMUniverse = {
    schemaVersion: 1,
    initializedAt: "2026-11-14T00:00:00Z",
    currentDate: "2026-11-14",
    season: 2027,
    teams: historical.map(standing => ({
      id: standing.teamId,
      name: `Team ${standing.teamId}`,
      abbreviation: String(standing.teamId),
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: false,
    })),
    players: [],
    transactions: [],
  };

  const before = structuredClone(universe);

  const initialized = await initializeHistoricalStandings(
    universe, 2027
  );

  assert.equal(initialized.teamStandings?.length, 90);

  console.log("Historical standings initialized: PASS");

  assert.equal(
    initialized.teamStandings!.filter(
      entry => entry.season === 2025
    ).length,
    30
  );

  console.log("All 2025 standings stored: PASS");

  assert.equal(
    initialized.teamStandings?.filter(
      entry => entry.season === 2024
    ).length,
    30
  );

  console.log("All 2024 standings stored: PASS");


  assert.equal(
    initialized.teamStandings!.filter(
      entry => entry.season === 2026
    ).length,
    30
  );

  console.log("All 2026 standings stored: PASS");

  assert.deepEqual(
    initialized.teamStandings!.filter(
      entry => entry.season === 2026
    ),
    historical
  );

  console.log("Actual historical records preserved: PASS");

  const repeated = await initializeHistoricalStandings(
    initialized, 2027
  );

  assert.equal(repeated, initialized);

  console.log("Repeated initialization avoids redundant loading: PASS");

  const simulated = structuredClone(initialized);

  simulated.season = 2028;
  simulated.currentDate = "2027-11-14";

  simulated.teamStandings!.push(
    ...simulated.teams.map(team => ({
      teamId: team.id,
      season: 2027,
      wins: 81,
      losses: 81,
    }))
  );

  const simulatedBefore = structuredClone(simulated);

  const advanced = await initializeHistoricalStandings(
    simulated, 2027
  );

  assert.equal(advanced.teamStandings?.length, 120);
  assert.deepEqual(advanced, simulatedBefore);

  console.log("Simulated season standings preserved: PASS");

  assert.equal(
    advanced.teamStandings!.some(
      entry => entry.season === 2028
    ),
    false
  );

  console.log("Future real-world standings excluded: PASS");

  const incomplete = structuredClone(initialized);

  incomplete.teamStandings!.shift();

  await assert.rejects(
    () => initializeHistoricalStandings(
      incomplete, 2027
    ),
    /Incomplete saved historical standings/
  );

  console.log("Incomplete historical records rejected: PASS");

  const duplicate = structuredClone(initialized);

  duplicate.teamStandings!.push({
    ...duplicate.teamStandings![0],
  });

  await assert.rejects(
    () => initializeHistoricalStandings(
      duplicate, 2027
    ),
    /Duplicate franchise standings/
  );

  console.log("Duplicate standings rejected: PASS");

  const unknown = structuredClone(initialized);

  unknown.teamStandings![0].teamId = 999;

  await assert.rejects(
    () => initializeHistoricalStandings(
      unknown, 2027
    ),
    /Unknown organization/
  );

  console.log("Unknown organization rejected: PASS");

  const unplayed = structuredClone(initialized);

  unplayed.teamStandings![0].wins = 0;
  unplayed.teamStandings![0].losses = 0;

  await assert.rejects(
    () => initializeHistoricalStandings(
      unplayed, 2027
    ),
    /Invalid saved historical standings/
  );

  console.log("Invalid historical record rejected: PASS");

  await assert.rejects(
    () => initializeHistoricalStandings(
      universe, 2028
    ),
    /Invalid initial franchise season/
  );

  console.log("Invalid initial season rejected: PASS");

  const incompleteLeague = {
    ...universe,
    teams: universe.teams.slice(0, 29),
  };

  await assert.rejects(
    () => initializeHistoricalStandings(
      incompleteLeague, 2027
    ),
    /30 unique organizations/
  );

  console.log("Incomplete league rejected: PASS");

  assert.deepEqual(universe, before);

  console.log("Original universe preserved: PASS");

  console.log("\nFRANCHISE STANDINGS STORAGE");

  console.table(
    [2024, 2025, 2026, 2027].map(season => ({
      season,
      records: advanced.teamStandings!.filter(
        entry => entry.season === season
      ).length,
      source: season < 2027
        ? "Historical MLB"
        : "Simulated franchise",
    }))
  );

  console.log(
    "\nHISTORICAL STANDINGS INITIALIZATION TESTS: PASS"
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
