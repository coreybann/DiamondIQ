import assert from "node:assert/strict";
import { buildTeamContractPreferenceContext } from "../../src/lib/play-gm/buildTeamContractPreferenceContext";
import type { TeamPositionStrength } from "../../src/lib/play-gm/evaluateTeamPositionStrength";

const strength: TeamPositionStrength = {
  teamId: 147,
  teamName: "New York Yankees",
  totalProjectedWar: 45,
  positions: [
    {
      position: "SS",
      playerCount: 1,
      projectedWar: 3,
      missingProjections: 0,
    },
    {
      position: "SP",
      playerCount: 5,
      projectedWar: 15,
      missingProjections: 0,
    },
    {
      position: "OF",
      playerCount: 5,
      projectedWar: 27,
      missingProjections: 0,
    },
  ],
};

const input = {
  position: "SS",
  projectedWar: 3,
  formerTeamId: 147,
};

const before = structuredClone(strength);

const context = buildTeamContractPreferenceContext(
  strength,
  input
);

assert.equal(context.playingTimeScore, 65);
assert.equal(context.competitivenessScore, 82.5);
assert.equal(context.familiarityScore, 90);

console.log("All three contextual preferences calculated: PASS");

const vacancy = buildTeamContractPreferenceContext(
  strength,
  { ...input, position: "C" }
);

assert.equal(vacancy.playingTimeScore, 100);

console.log("Positional vacancy recognized: PASS");

const rotation = buildTeamContractPreferenceContext(
  strength,
  { ...input, position: "SP" }
);

assert.equal(rotation.playingTimeScore, 65);

console.log("Starting rotation capacity respected: PASS");

const unfamiliar = buildTeamContractPreferenceContext(
  strength,
  { ...input, formerTeamId: 111 }
);

assert.equal(unfamiliar.familiarityScore, 50);

console.log("Unfamiliar organization evaluated: PASS");

const previous = buildTeamContractPreferenceContext(
  strength,
  {
    ...input,
    formerTeamId: 111,
    previousTeamIds: [147],
  }
);

assert.equal(previous.familiarityScore, 75);

console.log("Previous organizational experience recognized: PASS");

const incomplete = structuredClone(strength);
incomplete.positions[1].missingProjections = 2;

const partial = buildTeamContractPreferenceContext(
  incomplete,
  input
);

assert.ok(
  partial.competitivenessScore <
  context.competitivenessScore
);

console.log("Projection uncertainty incorporated: PASS");

assert.deepEqual(
  context,
  buildTeamContractPreferenceContext(strength, input)
);

console.log("Combined preference context deterministic: PASS");

assert.deepEqual(strength, before);

console.log("Original roster data unchanged: PASS");

console.log("\nTEAM PREFERENCE CONTEXT TESTS: PASS");
