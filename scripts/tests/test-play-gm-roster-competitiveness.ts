import assert from "node:assert/strict";
import { evaluateRosterCompetitiveness } from "../../src/lib/play-gm/evaluateRosterCompetitiveness";
import type { TeamPositionStrength } from "../../src/lib/play-gm/evaluateTeamPositionStrength";

const strength: TeamPositionStrength = {
  teamId: 147,
  teamName: "New York Yankees",
  totalProjectedWar: 45,
  positions: [
    {
      position: "SP",
      playerCount: 5,
      projectedWar: 15,
      missingProjections: 0,
    },
    {
      position: "RP",
      playerCount: 8,
      projectedWar: 8,
      missingProjections: 0,
    },
    {
      position: "OF",
      playerCount: 4,
      projectedWar: 12,
      missingProjections: 0,
    },
    {
      position: "IF",
      playerCount: 5,
      projectedWar: 10,
      missingProjections: 0,
    },
  ],
};

const before = structuredClone(strength);
const complete = evaluateRosterCompetitiveness(strength);

assert.equal(complete.teamId, 147);
assert.equal(complete.totalProjectedWar, 45);
assert.equal(complete.projectedWins, 93);
assert.equal(complete.competitivenessScore, 82.5);

console.log("Roster WAR converted to competitiveness: PASS");

assert.equal(complete.totalPlayers, 22);
assert.equal(complete.playersWithProjections, 22);
assert.equal(complete.projectionCoveragePercent, 100);

console.log("Complete projection coverage calculated: PASS");

const incomplete = structuredClone(strength);
incomplete.positions[0].missingProjections = 2;
incomplete.positions[1].missingProjections = 3;

const partial = evaluateRosterCompetitiveness(incomplete);

assert.equal(partial.missingProjections, 5);
assert.equal(partial.playersWithProjections, 17);
assert.equal(partial.projectionCoveragePercent, 77.27);
assert.equal(partial.provisional, true);

assert.ok(
  partial.competitivenessScore <
  complete.competitivenessScore
);

console.log("Incomplete roster projections handled: PASS");

const empty = evaluateRosterCompetitiveness({
  ...strength,
  totalProjectedWar: 0,
  positions: [],
});

assert.equal(empty.totalPlayers, 0);
assert.equal(empty.projectionCoveragePercent, 0);
assert.equal(empty.competitivenessScore, 50);

console.log("Empty roster receives neutral score: PASS");

assert.deepEqual(strength, before);

console.log("Original roster strength unchanged: PASS");

console.log("\nROSTER COMPETITIVENESS TESTS: PASS");
