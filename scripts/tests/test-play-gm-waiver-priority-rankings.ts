import assert from "node:assert/strict";
import { rankLeagueWaiverPriority } from "../../src/lib/play-gm/rankLeagueWaiverPriority";
import type { GMWaiverTeamStanding } from "../../src/lib/play-gm/waiverPriorityTypes";

const teamIds = Array.from(
  { length: 30 },
  (_, index) => 100 + index
);

const standings: GMWaiverTeamStanding[] = [
  ...teamIds.map((teamId, index) => ({
    teamId,
    season: 2025,
    wins: 60 + index,
    losses: 102 - index,
  })),
  ...teamIds.map((teamId, index) => ({
    teamId,
    season: 2026,
    wins: 55 + index * 2,
    losses: 107 - index * 2,
  })),
  ...teamIds.map((teamId, index) => ({
    teamId,
    season: 2027,
    wins: 30 - index,
    losses: 10 + index,
  })),
];

const before = structuredClone(standings);

function rank(
  records = standings,
  date = "2026-12-12",
  ids = teamIds
) {
  return rankLeagueWaiverPriority(
    ids,
    records,
    date,
    2027,
    "2027-03-25"
  );
}

const offseason = rank();

assert.equal(offseason.rankings.length, 30);

console.log("All 30 organizations ranked: PASS");

assert.equal(offseason.referenceSeason, 2026);
assert.equal(offseason.referencePeriod, "previous-season");

console.log("Previous-season standings selected during offseason: PASS");

assert.equal(offseason.rankings[0].teamId, 100);
assert.equal(offseason.rankings[0].priority, 1);

console.log("Worst organization receives highest priority: PASS");

assert.equal(offseason.rankings[29].teamId, 129);
assert.equal(offseason.rankings[29].priority, 30);

console.log("Best organization receives lowest priority: PASS");

assert.deepEqual(
  offseason.rankings.map(entry => entry.priority),
  Array.from({ length: 30 }, (_, index) => index + 1)
);

console.log("Unique sequential priorities assigned: PASS");

for (let i = 1; i < offseason.rankings.length; i++) {
  assert.ok(
    offseason.rankings[i].winningPercentage >=
    offseason.rankings[i - 1].winningPercentage
  );
}

console.log("Reverse winning percentage order preserved: PASS");

const earlySeason = rank(
  standings, "2027-04-23"
);

assert.equal(earlySeason.referenceSeason, 2026);
assert.deepEqual(
  earlySeason.rankings,
  offseason.rankings
);

console.log("Early-season priority remains unchanged: PASS");

const currentSeason = rank(
  standings, "2027-04-24"
);

assert.equal(currentSeason.referenceSeason, 2027);
assert.equal(currentSeason.referencePeriod, "current-season");

console.log("Current-season standings selected after transition: PASS");

assert.equal(currentSeason.rankings[0].teamId, 129);
assert.equal(currentSeason.rankings[29].teamId, 100);

console.log("Priority dynamically responds to new standings: PASS");

const tied = structuredClone(standings);

const tiedTeam = tied.find(
  entry => entry.teamId === 101 &&
    entry.season === 2026
)!;

tiedTeam.wins = 55;
tiedTeam.losses = 107;

const previousTeam = tied.find(
  entry => entry.teamId === 101 &&
    entry.season === 2025
)!;

previousTeam.wins = 50;
previousTeam.losses = 112;

const tiebreaker = rank(tied);

assert.equal(tiebreaker.rankings[0].teamId, 101);
assert.equal(tiebreaker.rankings[1].teamId, 100);

console.log("Previous-season tiebreaker applied: PASS");

previousTeam.wins = 60;
previousTeam.losses = 102;

const fallback = rank(tied);

assert.equal(fallback.rankings[0].teamId, 100);
assert.equal(fallback.rankings[1].teamId, 101);

console.log("Deterministic fallback tiebreaker applied: PASS");

const missing = standings.filter(
  entry => !(
    entry.teamId === 100 &&
    entry.season === 2026
  )
);

assert.throws(
  () => rank(missing),
  /Missing reference standings/
);

console.log("Missing reference standings rejected: PASS");

const unplayed = structuredClone(standings);

const unplayedTeam = unplayed.find(
  entry => entry.teamId === 100 &&
    entry.season === 2026
)!;

unplayedTeam.wins = 0;
unplayedTeam.losses = 0;

assert.throws(
  () => rank(unplayed),
  /Missing reference standings/
);

console.log("Unplayed reference season rejected: PASS");

assert.throws(
  () => rank([...standings, standings[0]]),
  /Duplicate organization standings/
);

console.log("Duplicate standings rejected: PASS");

assert.throws(
  () => rank([
    ...standings,
    {
      teamId: 999,
      season: 2026,
      wins: 80,
      losses: 82,
    },
  ]),
  /Unknown organization/
);

console.log("Unknown organization rejected: PASS");

assert.throws(
  () => rank(
    standings,
    "2026-12-12",
    teamIds.slice(0, 29)
  ),
  /30 unique MLB organizations/
);

console.log("Incomplete league rejected: PASS");

assert.throws(
  () => rank(
    standings,
    "2026-12-12",
    [...teamIds.slice(0, 29), teamIds[0]]
  ),
  /30 unique MLB organizations/
);

console.log("Duplicate organization IDs rejected: PASS");

const reversed = rank(
  [...standings].reverse(),
  "2026-12-12",
  [...teamIds].reverse()
);

assert.deepEqual(
  reversed.rankings,
  offseason.rankings
);

console.log("Rankings independent of input order: PASS");

assert.deepEqual(standings, before);

console.log("Original standings preserved: PASS");

console.log("\nOFFSEASON WAIVER PRIORITY");

console.table(
  offseason.rankings.map(entry => ({
    priority: entry.priority,
    teamId: entry.teamId,
    wins: entry.wins,
    losses: entry.losses,
    winPct: entry.winningPercentage.toFixed(3),
  }))
);

console.log("\nWAIVER PRIORITY RANKING TESTS: PASS");
