import type { GMWaiverTeamStanding } from "../../src/lib/play-gm/waiverPriorityTypes";
import assert from "node:assert/strict";
import { loadStartingUniverse } from "../../src/lib/play-gm/loadStartingUniverse";
import { rankLeagueWaiverPriority } from "../../src/lib/play-gm/rankLeagueWaiverPriority";

async function main() {
  console.log("Loading complete starting universe...");

  const { universe, phase } =
    await loadStartingUniverse("2026-11-14");

  assert.equal(universe.teams.length, 30);

  console.log("All MLB organizations initialized: PASS");

  assert.ok(universe.players.length > 0);

  console.log("Player database initialized: PASS");

  assert.equal(universe.season, 2027);

  console.log("Starting season preserved: PASS");

  assert.equal(universe.currentDate, "2026-11-14");

  console.log("Starting date preserved: PASS");

  assert.equal(phase, "offseason");

  console.log("Franchise phase preserved: PASS");

  assert.ok(
    universe.teams.every(
      team => team.ownershipBudget !== undefined
    )
  );

  console.log("Ownership budgets initialized: PASS");

  assert.ok(
    (universe.freeAgentCandidates?.length ?? 0) > 0
  );

  console.log("Free-agent database initialized: PASS");

  assert.equal(universe.teamStandings?.length, 90);

  console.log("Historical standings initialized: PASS");

  for (const season of [2024, 2025, 2026]) {
    const records: GMWaiverTeamStanding[] = universe.teamStandings!.filter(
      entry => entry.season === season
    );

    assert.equal(records.length, 30);

    assert.deepEqual(
      records.map(entry => entry.teamId).sort((a, b) => a - b),
      universe.teams.map(team => team.id).sort((a, b) => a - b)
    );

    console.log(
      `${season} standings match franchise organizations: PASS`
    );
  }

  const priority = rankLeagueWaiverPriority(
    universe.teams.map(team => team.id),
    universe.teamStandings!,
    universe.currentDate,
    universe.season,
    "2027-03-25"
  );

  assert.equal(priority.rankings.length, 30);
  assert.equal(priority.referenceSeason, 2026);

  console.log("Franchise waiver priority available: PASS");

  console.log("\nSTARTING UNIVERSE SUMMARY");

  console.table([{
    season: universe.season,
    date: universe.currentDate,
    phase,
    organizations: universe.teams.length,
    players: universe.players.length,
    freeAgents: universe.freeAgentCandidates?.length ?? 0,
    standingsRecords: universe.teamStandings?.length ?? 0,
    ownershipBudgets: universe.teams.filter(
      team => team.ownershipBudget
    ).length,
  }]);

  console.log(
    "\nSTARTING UNIVERSE STANDINGS INTEGRATION: PASS"
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
