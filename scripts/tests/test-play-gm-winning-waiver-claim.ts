import assert from "node:assert/strict";
import { selectWinningWaiverClaim } from "../../src/lib/play-gm/selectWinningWaiverClaim";
import type { GMWaiverTeamStanding } from "../../src/lib/play-gm/waiverPriorityTypes";

function standing(
  teamId: number,
  wins: number,
  losses: number,
  season = 2026
): GMWaiverTeamStanding {
  return { teamId, season, wins, losses };
}

const select = selectWinningWaiverClaim;

const empty = select(147, [], 2026, []);

assert.equal(empty.status, "no-claims");
assert.equal(empty.winningTeamId, null);
assert.deepEqual(empty.highestPriorityTeamIds, []);

console.log("No claims correctly detected: PASS");

const single = select(147, [111], 2026, []);

assert.equal(single.status, "winner");
assert.equal(single.winningTeamId, 111);

console.log("Single claiming organization selected: PASS");

const standings = [
  standing(111, 80, 82),
  standing(119, 60, 102),
  standing(110, 90, 72),
  standing(121, 70, 92),
];

const multiple = select(
  147, [111, 119, 110, 121], 2026, standings
);

assert.equal(multiple.status, "winner");
assert.equal(multiple.winningTeamId, 119);
assert.deepEqual(multiple.highestPriorityTeamIds, [119]);

console.log("Lowest winning percentage wins multiple claims: PASS");

const leagueTie = select(147, [111, 119], 2026, [
  standing(111, 81, 81),
  standing(119, 81, 81),
  standing(111, 90, 72, 2025),
  standing(119, 70, 92, 2025),
]);

assert.equal(leagueTie.winningTeamId, 119);

console.log("Historical priority independent of league: PASS");

const historicalTie = select(147, [111, 110], 2026, [
  standing(111, 81, 81),
  standing(110, 81, 81),
  standing(111, 70, 92, 2025),
  standing(110, 90, 72, 2025),
]);

assert.equal(historicalTie.winningTeamId, 111);

console.log("Historical tiebreaker applied: PASS");

const deeperTie = select(147, [111, 110], 2026, [
  standing(111, 81, 81),
  standing(110, 81, 81),
  standing(111, 80, 82, 2025),
  standing(110, 80, 82, 2025),
  standing(111, 90, 72, 2024),
  standing(110, 70, 92, 2024),
]);

assert.equal(deeperTie.winningTeamId, 110);

console.log("Deeper historical tiebreaker applied: PASS");

const unresolved = select(147, [111, 110, 119], 2026, [
  standing(111, 70, 92),
  standing(110, 70, 92),
  standing(119, 90, 72),
]);

assert.equal(unresolved.status, "unresolved-tie");
assert.equal(unresolved.winningTeamId, null);
assert.deepEqual(
  unresolved.highestPriorityTeamIds,
  [110, 111]
);

console.log("Unresolved highest-priority tie blocks award: PASS");

const lowerTie = select(147, [111, 110, 119], 2026, [
  standing(111, 90, 72),
  standing(110, 90, 72),
  standing(119, 60, 102),
]);

assert.equal(lowerTie.winningTeamId, 119);

console.log("Lower-priority tie does not block winner: PASS");

const allTied = select(147, [111, 110, 116], 2026, [
  standing(111, 81, 81),
  standing(110, 81, 81),
  standing(116, 81, 81),
]);

assert.equal(allTied.status, "unresolved-tie");
assert.deepEqual(
  allTied.highestPriorityTeamIds,
  [110, 111, 116]
);

console.log("Multiple unresolved organizations preserved: PASS");

assert.deepEqual(
  select(147, [121, 110, 119, 111], 2026, standings),
  multiple
);

console.log("Claim submission order does not affect winner: PASS");

assert.deepEqual(
  select(
    147,
    [111, 119, 110, 121],
    2026,
    [...standings].reverse()
  ),
  multiple
);

console.log("Standings input order does not affect winner: PASS");

assert.throws(
  () => select(147, [111, 111], 2026, standings),
  /Duplicate claiming organizations/
);

console.log("Duplicate claiming organizations rejected: PASS");

assert.throws(
  () => select(147, [147], 2026, standings),
  /cannot claim its own player/
);

console.log("Originating organization rejected: PASS");

assert.throws(
  () => select(147, [999], 2026, standings),
  /Unknown MLB organization/
);

console.log("Unknown claiming organization rejected: PASS");

assert.throws(
  () => select(999, [], 2026, standings),
  /Unknown MLB organization/
);

console.log("Unknown originating organization rejected: PASS");

assert.throws(
  () => select(147, [111], 2026.5, standings),
  /Invalid waiver reference season/
);

console.log("Invalid reference season rejected: PASS");

assert.throws(
  () => select(147, [111, 119], 2026, [
    standing(111, 81, 81),
  ]),
  /Missing reference season standings/
);

console.log("Missing reference standings rejected: PASS");

const ids = [111, 119, 110, 121];
const beforeIds = structuredClone(ids);
const beforeStandings = structuredClone(standings);

select(147, ids, 2026, standings);

assert.deepEqual(ids, beforeIds);
assert.deepEqual(standings, beforeStandings);

console.log("Original claim and standings data preserved: PASS");

console.log("\nWINNING WAIVER CLAIM SELECTION TESTS: PASS");

{
  const repeatStandings = [
    standing(111, 60, 102),
    standing(119, 90, 72),
    standing(110, 70, 92),
  ];

  const restricted = select(
    147, [111, 119], 2026, repeatStandings, [111]
  );

  assert.equal(restricted.status, "winner");
  assert.equal(restricted.winningTeamId, 119);

  console.log("Unrestricted claimant receives priority: PASS");

  const multipleRestricted = select(
    147, [111, 119, 110], 2026,
    repeatStandings, [111, 110]
  );

  assert.equal(multipleRestricted.winningTeamId, 119);

  console.log("Multiple restricted claimants deprioritized: PASS");

  const allRestricted = select(
    147, [111, 119, 110], 2026,
    repeatStandings, [111, 119, 110]
  );

  assert.equal(allRestricted.winningTeamId, 111);

  console.log("Normal priority preserved when all claimants restricted: PASS");

  const soleRestricted = select(
    147, [111], 2026, [], [111]
  );

  assert.equal(soleRestricted.winningTeamId, 111);

  console.log("Sole restricted claimant remains eligible: PASS");

  const mixed = select(
    147, [111, 119, 110], 2026,
    repeatStandings, [111]
  );

  assert.equal(mixed.winningTeamId, 110);

  console.log("Normal priority applied among unrestricted claimants: PASS");

  const restrictedTie = select(
    147, [111, 119, 110], 2026,
    [
      standing(111, 60, 102),
      standing(119, 81, 81),
      standing(110, 81, 81),
    ],
    [111]
  );

  assert.equal(restrictedTie.status, "unresolved-tie");
  assert.equal(restrictedTie.winningTeamId, null);
  assert.deepEqual(
    restrictedTie.highestPriorityTeamIds,
    [110, 119]
  );

  console.log("Unrestricted tie does not promote restricted claimant: PASS");

  const historicalRestricted = select(
    147, [111, 119], 2026,
    [
      standing(111, 81, 81),
      standing(119, 81, 81),
      standing(111, 90, 72, 2025),
      standing(119, 70, 92, 2025),
    ],
    [111, 119]
  );

  assert.equal(historicalRestricted.winningTeamId, 119);

  console.log("Historical tiebreaker preserved among restricted claimants: PASS");

  assert.throws(
    () => select(
      147, [111, 119], 2026,
      repeatStandings, [111, 111]
    ),
    /Duplicate restricted organizations/
  );

  console.log("Duplicate restrictions rejected: PASS");

  assert.throws(
    () => select(
      147, [111, 119], 2026,
      repeatStandings, [110]
    ),
    /Restricted organization must have a pending claim/
  );

  console.log("Restrictions on nonclaiming organizations rejected: PASS");

  const claimantIds = [111, 119, 110];
  const restrictedIds = [111, 110];

  const beforeClaimants = [...claimantIds];
  const beforeRestrictions = [...restrictedIds];
  const beforeStandings = structuredClone(repeatStandings);

  select(
    147, claimantIds, 2026,
    repeatStandings, restrictedIds
  );

  assert.deepEqual(claimantIds, beforeClaimants);
  assert.deepEqual(restrictedIds, beforeRestrictions);
  assert.deepEqual(repeatStandings, beforeStandings);

  console.log("Original priority inputs preserved: PASS");

  console.log("\nREPEAT-CLAIM PRIORITY TESTS: PASS");
}
