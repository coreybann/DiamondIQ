import assert from "node:assert/strict";
import { compareWaiverClaimPriority } from "../../src/lib/play-gm/compareWaiverClaimPriority";
import type { GMWaiverTeamStanding } from "../../src/lib/play-gm/waiverPriorityTypes";

function standing(
  teamId: number,
  wins: number,
  losses: number,
  season = 2026
): GMWaiverTeamStanding {
  return { teamId, season, wins, losses };
}

const compare = compareWaiverClaimPriority;

const primary = compare(147, 111, 119, 2026, [
  standing(111, 90, 72),
  standing(119, 70, 92),
]);

assert.equal(primary.preferredTeamId, 119);
assert.equal(primary.reason, "reference-season");
assert.equal(primary.decidingSeason, 2026);

console.log("Lower winning percentage determines priority: PASS");

const sameLeague = compare(147, 111, 119, 2026, [
  standing(111, 81, 81),
  standing(119, 81, 81),
]);

assert.equal(sameLeague.preferredTeamId, null);
assert.equal(sameLeague.reason, "unresolved-tie");

console.log("American League preference not applied to tied claims: PASS");

const nationalLeague = compare(121, 111, 119, 2026, [
  standing(111, 81, 81),
  standing(119, 81, 81),
]);

assert.equal(nationalLeague.preferredTeamId, null);
assert.equal(nationalLeague.reason, "unresolved-tie");

console.log("National League preference not applied to tied claims: PASS");

const historical = [
  standing(111, 81, 81),
  standing(110, 81, 81),
  standing(111, 70, 92, 2025),
  standing(110, 90, 72, 2025),
];

const previous = compare(
  147, 111, 110, 2026, historical
);

assert.equal(previous.preferredTeamId, 111);
assert.equal(previous.reason, "historical-season");
assert.equal(previous.decidingSeason, 2025);

console.log("Previous-season tiebreaker applied: PASS");

const deeper = [
  standing(111, 81, 81),
  standing(110, 81, 81),
  standing(111, 80, 82, 2025),
  standing(110, 80, 82, 2025),
  standing(111, 90, 72, 2024),
  standing(110, 70, 92, 2024),
];

const deeperResult = compare(
  147, 111, 110, 2026, deeper
);

assert.equal(deeperResult.preferredTeamId, 110);
assert.equal(deeperResult.decidingSeason, 2024);

console.log("Deeper historical tiebreaker applied: PASS");

const oppositeLeague = compare(147, 119, 121, 2026, [
  standing(119, 81, 81),
  standing(121, 81, 81),
  standing(119, 95, 67, 2025),
  standing(121, 75, 87, 2025),
]);

assert.equal(oppositeLeague.preferredTeamId, 121);
assert.equal(oppositeLeague.reason, "historical-season");

console.log("Historical tiebreaker works for opposite-league teams: PASS");

const unresolved = compare(147, 111, 110, 2026, [
  standing(111, 81, 81),
  standing(110, 81, 81),
]);

assert.equal(unresolved.preferredTeamId, null);
assert.equal(unresolved.comparison, 0);
assert.equal(unresolved.reason, "unresolved-tie");

console.log("Unresolved ties do not produce arbitrary winners: PASS");

const missingHistory = compare(147, 111, 110, 2026, [
  standing(111, 81, 81),
  standing(110, 81, 81),
  standing(111, 70, 92, 2025),
  standing(111, 60, 102, 2024),
  standing(110, 90, 72, 2024),
]);

assert.equal(missingHistory.preferredTeamId, null);

console.log("Missing historical season cannot be bypassed: PASS");

const unplayedHistory = compare(147, 111, 110, 2026, [
  standing(111, 81, 81),
  standing(110, 81, 81),
  standing(111, 0, 0, 2025),
  standing(110, 81, 81, 2025),
]);

assert.equal(unplayedHistory.preferredTeamId, null);

console.log("Unplayed historical records cannot determine priority: PASS");

const reversed = compare(
  147, 110, 111, 2026, historical
);

assert.equal(reversed.preferredTeamId, 111);
assert.equal(reversed.comparison, 1);

console.log("Claim order does not affect preferred organization: PASS");

assert.deepEqual(
  compare(147, 111, 110, 2026, [...historical].reverse()),
  previous
);

console.log("Standings input order does not affect priority: PASS");

assert.throws(
  () => compare(147, 147, 111, 2026, historical),
  /cannot claim its own player/
);

console.log("Originating organization cannot claim own player: PASS");

assert.throws(
  () => compare(147, 111, 111, 2026, historical),
  /must be different/
);

console.log("Duplicate claiming organizations rejected: PASS");

assert.throws(
  () => compare(147, 111, 999, 2026, historical),
  /Unknown MLB organization/
);

console.log("Unknown claiming organization rejected: PASS");

assert.throws(
  () => compare(147, 111, 110, 2026, [
    standing(111, 81, 81),
  ]),
  /Missing reference season standings/
);

console.log("Missing reference standings rejected: PASS");

assert.throws(
  () => compare(147, 111, 110, 2026, [
    ...historical,
    historical[0],
  ]),
  /Duplicate organization standings/
);

console.log("Duplicate standings rejected: PASS");

assert.throws(
  () => compare(147, 111, 110, 2026.5, historical),
  /Invalid waiver reference season/
);

console.log("Invalid reference season rejected: PASS");

const before = structuredClone(historical);

compare(147, 111, 110, 2026, historical);

assert.deepEqual(historical, before);

console.log("Original standings preserved: PASS");

console.log("\nWAIVER CLAIM PRIORITY TESTS: PASS");
