import assert from "node:assert/strict";
import { evaluatePlayingTimeOpportunity } from "../../src/lib/play-gm/evaluatePlayingTimeOpportunity";

const input = {
  projectedWar: 3,
  existingPositionWar: 3,
  positionPlayerCount: 1,
};

const baseline = evaluatePlayingTimeOpportunity(input);

assert.equal(baseline.playingTimeScore, 65);
assert.equal(baseline.opportunity, "strong");

console.log("Equal positional competition evaluated: PASS");

const vacant = evaluatePlayingTimeOpportunity({
  ...input,
  existingPositionWar: 0,
  positionPlayerCount: 0,
});

assert.equal(vacant.playingTimeScore, 100);
assert.equal(vacant.opportunity, "excellent");

console.log("Vacant position rewarded: PASS");

const stronger = evaluatePlayingTimeOpportunity({
  ...input,
  projectedWar: 5,
});

assert.ok(
  stronger.playingTimeScore > baseline.playingTimeScore
);

console.log("Superior player receives greater opportunity: PASS");

const weaker = evaluatePlayingTimeOpportunity({
  ...input,
  projectedWar: 1,
});

assert.ok(
  weaker.playingTimeScore < baseline.playingTimeScore
);

console.log("Stronger incumbent reduces opportunity: PASS");

const crowded = evaluatePlayingTimeOpportunity({
  ...input,
  existingPositionWar: 12,
  positionPlayerCount: 4,
});

assert.equal(crowded.playingTimeScore, 41);
assert.equal(crowded.opportunity, "limited");

console.log("Crowded position reduces opportunity: PASS");

const blocked = evaluatePlayingTimeOpportunity({
  ...input,
  projectedWar: -2,
  existingPositionWar: 8,
});

assert.equal(blocked.playingTimeScore, 0);

console.log("Minimum opportunity score enforced: PASS");

const deep = evaluatePlayingTimeOpportunity({
  ...input,
  existingPositionWar: 30,
  positionPlayerCount: 10,
});

assert.equal(deep.depthPenalty, 30);

console.log("Maximum depth penalty enforced: PASS");

assert.deepEqual(
  baseline,
  evaluatePlayingTimeOpportunity(input)
);

console.log("Playing-time evaluation deterministic: PASS");

assert.throws(() =>
  evaluatePlayingTimeOpportunity({
    ...input,
    positionPlayerCount: -1,
  })
);

assert.throws(() =>
  evaluatePlayingTimeOpportunity({
    ...input,
    projectedWar: NaN,
  })
);

assert.throws(() =>
  evaluatePlayingTimeOpportunity({
    ...input,
    positionPlayerCount: Infinity,
  })
);

console.log("Invalid playing-time inputs rejected: PASS");


const rotation = evaluatePlayingTimeOpportunity({
  projectedWar: 3,
  existingPositionWar: 15,
  positionPlayerCount: 5,
  position: "SP",
});

assert.equal(rotation.positionCapacity, 5);
assert.equal(rotation.depthPenalty, 0);
assert.equal(rotation.playingTimeScore, 65);

console.log("Standard starting rotation evaluated: PASS");

const crowdedRotation = evaluatePlayingTimeOpportunity({
  projectedWar: 3,
  existingPositionWar: 21,
  positionPlayerCount: 7,
  position: "SP",
});

assert.equal(crowdedRotation.depthPenalty, 16);
assert.equal(crowdedRotation.playingTimeScore, 49);

console.log("Crowded starting rotation penalized: PASS");

const shortRotation = evaluatePlayingTimeOpportunity({
  projectedWar: 3,
  existingPositionWar: 9,
  positionPlayerCount: 3,
  position: "SP",
});

assert.equal(shortRotation.availableRoles, 2);
assert.equal(shortRotation.vacancyBonus, 8);
assert.equal(shortRotation.playingTimeScore, 73);

console.log("Rotation vacancies rewarded: PASS");

const bullpen = evaluatePlayingTimeOpportunity({
  projectedWar: 1,
  existingPositionWar: 6,
  positionPlayerCount: 6,
  position: "RP",
});

assert.equal(bullpen.positionCapacity, 8);
assert.equal(bullpen.availableRoles, 2);
assert.equal(bullpen.vacancyBonus, 5);
assert.equal(bullpen.playingTimeScore, 70);

console.log("Bullpen opportunities evaluated: PASS");

const shortstop = evaluatePlayingTimeOpportunity({
  projectedWar: 3,
  existingPositionWar: 9,
  positionPlayerCount: 3,
  position: "SS",
});

assert.equal(shortstop.positionCapacity, 1);
assert.equal(shortstop.depthPenalty, 16);
assert.equal(shortstop.playingTimeScore, 49);

assert.ok(
  shortRotation.playingTimeScore >
  shortstop.playingTimeScore
);

console.log("Position-specific competition distinguished: PASS");

const genericPitcher = evaluatePlayingTimeOpportunity({
  projectedWar: 2,
  existingPositionWar: 26,
  positionPlayerCount: 13,
  position: "P",
});

assert.equal(genericPitcher.positionCapacity, 13);
assert.equal(genericPitcher.depthPenalty, 0);

console.log("Unclassified pitchers supported: PASS");

console.log("\nPLAYING-TIME OPPORTUNITY TESTS: PASS");
