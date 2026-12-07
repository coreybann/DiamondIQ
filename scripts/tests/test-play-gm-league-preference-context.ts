import assert from "node:assert/strict";
import { buildLeagueContractPreferenceContext } from "../../src/lib/play-gm/buildLeagueContractPreferenceContext";
import type { TeamPositionStrength } from "../../src/lib/play-gm/evaluateTeamPositionStrength";

const teamIds = [
  108, 109, 110, 111, 112, 113,
  114, 115, 116, 117, 118, 119,
  120, 121, 133, 134, 135, 136,
  137, 138, 139, 140, 141, 142,
  143, 144, 145, 146, 147, 158,
];

const strengths: TeamPositionStrength[] = teamIds.map(
  (teamId) => ({
    teamId,
    teamName: `Team ${teamId}`,
    totalProjectedWar: 35,
    positions: [
      {
        position: "SS",
        playerCount: 1,
        projectedWar: 3,
        missingProjections: 0,
      },
      {
        position: "P",
        playerCount: 13,
        projectedWar: 32,
        missingProjections: 0,
      },
    ],
  })
);

const input = {
  position: "SS",
  projectedWar: 3,
  formerTeamId: 147,
};

const before = structuredClone(strengths);

const context = buildLeagueContractPreferenceContext(
  strengths,
  input
);

assert.equal(context.size, 30);

assert.ok(
  teamIds.every((teamId) => context.has(teamId))
);

console.log("All 30 organizations evaluated: PASS");

assert.equal(context.get(147)?.familiarityScore, 90);
assert.equal(context.get(111)?.familiarityScore, 50);

console.log("Former organization preference preserved: PASS");

assert.equal(context.get(147)?.playingTimeScore, 65);
assert.equal(context.get(111)?.playingTimeScore, 65);

console.log("Equivalent roster opportunities evaluated equally: PASS");

const adjusted = structuredClone(strengths);

const boston = adjusted.find(
  (team) => team.teamId === 111
)!;

boston.totalProjectedWar = 52;
boston.positions[1].projectedWar = 49;

const improved = buildLeagueContractPreferenceContext(
  adjusted,
  input
);

assert.ok(
  improved.get(111)!.competitivenessScore >
  improved.get(147)!.competitivenessScore
);

console.log("Team-specific competitiveness preserved: PASS");

assert.deepEqual(
  context,
  buildLeagueContractPreferenceContext(strengths, input)
);

console.log("League preference context deterministic: PASS");

assert.throws(() =>
  buildLeagueContractPreferenceContext(
    [...strengths, strengths[0]],
    input
  )
);

console.log("Duplicate organizations rejected: PASS");

assert.equal(
  buildLeagueContractPreferenceContext([], input).size,
  0
);

console.log("Empty team collection handled: PASS");

assert.deepEqual(strengths, before);

console.log("Original league roster data unchanged: PASS");

console.log("\nLEAGUE PREFERENCE CONTEXT TESTS: PASS");
