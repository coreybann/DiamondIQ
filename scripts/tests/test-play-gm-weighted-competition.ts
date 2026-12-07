import assert from "node:assert/strict";
import { getPlayingTimePositionWeight } from "../../src/lib/play-gm/getPlayingTimePositionWeight";
import { evaluatePlayingTimeOpportunity } from "../../src/lib/play-gm/evaluatePlayingTimeOpportunity";
import { buildTeamContractPreferenceContext } from "../../src/lib/play-gm/buildTeamContractPreferenceContext";
import type { TeamPositionStrength } from "../../src/lib/play-gm/evaluateTeamPositionStrength";

assert.equal(getPlayingTimePositionWeight("SP", "P"), 5 / 13);
assert.equal(getPlayingTimePositionWeight("RP", "P"), 8 / 13);

assert.equal(
  getPlayingTimePositionWeight("SP", "P") +
  getPlayingTimePositionWeight("RP", "P"),
  1
);

console.log("Generic pitcher weights distributed correctly: PASS");

assert.equal(getPlayingTimePositionWeight("CF", "OF"), 1 / 3);
assert.equal(getPlayingTimePositionWeight("SS", "IF"), 1 / 4);

console.log("Generic fielding positions weighted correctly: PASS");

assert.equal(getPlayingTimePositionWeight("SS", "C"), 0);
assert.equal(getPlayingTimePositionWeight("SP", "RP"), 0);

console.log("Unrelated positions excluded: PASS");

assert.equal(getPlayingTimePositionWeight("RP", "CP"), 1);
assert.equal(getPlayingTimePositionWeight("SS", "SS"), 1);

console.log("Direct positional competition preserved: PASS");

const fractional = evaluatePlayingTimeOpportunity({
  position: "SP",
  projectedWar: 3,
  existingPositionWar: 7.5,
  positionPlayerCount: 2.5,
});

assert.equal(fractional.availableRoles, 2.5);
assert.equal(fractional.playingTimeScore, 75);

console.log("Fractional competition supported: PASS");

const strength: TeamPositionStrength = {
  teamId: 147,
  teamName: "New York Yankees",
  totalProjectedWar: 26,
  positions: [
    {
      position: "P",
      playerCount: 13,
      projectedWar: 26,
      missingProjections: 0,
    },
  ],
};

const rotation = buildTeamContractPreferenceContext(
  strength,
  {
    position: "SP",
    projectedWar: 2,
    formerTeamId: null,
  }
);

assert.equal(rotation.playingTimeScore, 65);

console.log("Generic pitchers correctly allocated to rotation: PASS");

const bullpen = buildTeamContractPreferenceContext(
  strength,
  {
    position: "RP",
    projectedWar: 2,
    formerTeamId: null,
  }
);

assert.equal(bullpen.playingTimeScore, 65);

console.log("Generic pitchers correctly allocated to bullpen: PASS");

console.log("\nWEIGHTED COMPETITION TESTS: PASS");
