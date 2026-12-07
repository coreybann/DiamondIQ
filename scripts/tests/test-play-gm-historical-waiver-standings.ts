import assert from "node:assert/strict";
import { loadHistoricalWaiverStandings } from "../../src/lib/play-gm/loadHistoricalWaiverStandings";
import { rankLeagueWaiverPriority } from "../../src/lib/play-gm/rankLeagueWaiverPriority";

async function main() {
  const [standings2025, standings2026] =
    await Promise.all([
      loadHistoricalWaiverStandings(2025),
      loadHistoricalWaiverStandings(2026),
    ]);

  assert.equal(standings2025.length, 30);

  console.log("2025 MLB standings loaded: PASS");

  assert.equal(standings2026.length, 30);

  console.log("2026 MLB standings loaded: PASS");

  for (const standings of [
    standings2025,
    standings2026,
  ]) {
    assert.equal(
      new Set(
        standings.map(entry => entry.teamId)
      ).size,
      30
    );

    assert.ok(
      standings.every(
        entry =>
          entry.wins >= 0 &&
          entry.losses >= 0 &&
          entry.wins + entry.losses > 0
      )
    );

    const totalWins = standings.reduce(
      (sum, entry) => sum + entry.wins,
      0
    );

    const totalLosses = standings.reduce(
      (sum, entry) => sum + entry.losses,
      0
    );

    assert.equal(totalWins, totalLosses);

    console.log(
      `${standings[0].season} league standings validated: PASS`
    );
  }

  const teamIds = standings2026.map(
    entry => entry.teamId
  );

  assert.deepEqual(
    standings2025.map(entry => entry.teamId),
    teamIds
  );

  console.log("Organization IDs consistent across seasons: PASS");

  const rankings = rankLeagueWaiverPriority(
    teamIds,
    [...standings2025, ...standings2026],
    "2026-12-12",
    2027,
    "2027-03-25"
  );

  assert.equal(rankings.referenceSeason, 2026);
  assert.equal(rankings.rankings.length, 30);

  console.log("Actual MLB waiver priority generated: PASS");

  for (let i = 1; i < rankings.rankings.length; i++) {
    assert.ok(
      rankings.rankings[i].winningPercentage >=
      rankings.rankings[i - 1].winningPercentage
    );
  }

  console.log("Actual standings correctly prioritized: PASS");

  const yankees = rankings.rankings.find(
    entry => entry.teamId === 147
  );

  assert.ok(yankees);

  console.log("New York Yankees identified: PASS");

  console.log("\n2027 OFFSEASON WAIVER PRIORITY");

  console.table(
    rankings.rankings.map(entry => ({
      priority: entry.priority,
      teamId: entry.teamId,
      wins: entry.wins,
      losses: entry.losses,
      winPct: entry.winningPercentage.toFixed(3),
      previousWinPct:
        entry.previousSeasonWinningPercentage
          ?.toFixed(3) ?? "N/A",
    }))
  );

  console.log("\nYANKEES WAIVER PRIORITY");

  console.table([yankees]);

  console.log(
    "\nHISTORICAL WAIVER STANDINGS TESTS: PASS"
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
