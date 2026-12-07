import assert from "node:assert/strict";
import { evaluateTeamCompetitiveness } from "../../src/lib/play-gm/evaluateTeamCompetitiveness";

const elite = evaluateTeamCompetitiveness({
  totalProjectedWar: 52,
});

assert.equal(elite.projectedWins, 100);
assert.equal(elite.competitivenessScore, 100);
assert.equal(elite.classification, "championship-contender");

console.log("Championship contender evaluated: PASS");

const playoff = evaluateTeamCompetitiveness({
  totalProjectedWar: 45,
});

assert.equal(playoff.projectedWins, 93);
assert.equal(playoff.competitivenessScore, 82.5);
assert.equal(playoff.classification, "playoff-contender");

console.log("Playoff contender evaluated: PASS");

const competitive = evaluateTeamCompetitiveness({
  totalProjectedWar: 35,
});

assert.equal(competitive.projectedWins, 83);
assert.equal(competitive.competitivenessScore, 57.5);
assert.equal(competitive.classification, "competitive");

console.log("Competitive team evaluated: PASS");

const retooling = evaluateTeamCompetitiveness({
  totalProjectedWar: 25,
});

assert.equal(retooling.competitivenessScore, 32.5);
assert.equal(retooling.classification, "retooling");

console.log("Retooling team evaluated: PASS");

const rebuilding = evaluateTeamCompetitiveness({
  totalProjectedWar: 15,
});

assert.equal(rebuilding.competitivenessScore, 7.5);
assert.equal(rebuilding.classification, "rebuilding");

console.log("Rebuilding team evaluated: PASS");

const incomplete = evaluateTeamCompetitiveness({
  totalProjectedWar: 52,
  projectionCoveragePercent: 50,
});

assert.equal(incomplete.competitivenessScore, 75);
assert.equal(incomplete.provisional, true);

console.log("Incomplete projections reduce confidence: PASS");

const unknown = evaluateTeamCompetitiveness({
  totalProjectedWar: 0,
  projectionCoveragePercent: 0,
});

assert.equal(unknown.competitivenessScore, 50);

console.log("Missing projections receive neutral score: PASS");

const incompleteRebuild = evaluateTeamCompetitiveness({
  totalProjectedWar: 15,
  projectionCoveragePercent: 50,
});

assert.equal(incompleteRebuild.competitivenessScore, 28.75);

console.log("Incomplete projections avoid excessive penalties: PASS");

const maximum = evaluateTeamCompetitiveness({
  totalProjectedWar: 200,
});

const minimum = evaluateTeamCompetitiveness({
  totalProjectedWar: -100,
});

assert.equal(maximum.projectedWins, 162);
assert.equal(maximum.competitivenessScore, 100);
assert.equal(minimum.projectedWins, 0);
assert.equal(minimum.competitivenessScore, 0);

console.log("Competitiveness boundaries enforced: PASS");

assert.equal(elite.provisional, false);

assert.deepEqual(
  elite,
  evaluateTeamCompetitiveness({
    totalProjectedWar: 52,
  })
);

console.log("Competitiveness evaluation deterministic: PASS");

assert.throws(() =>
  evaluateTeamCompetitiveness({
    totalProjectedWar: NaN,
  })
);

assert.throws(() =>
  evaluateTeamCompetitiveness({
    totalProjectedWar: 35,
    projectionCoveragePercent: 101,
  })
);

assert.throws(() =>
  evaluateTeamCompetitiveness({
    totalProjectedWar: 35,
    projectionCoveragePercent: -1,
  })
);

console.log("Invalid competitiveness inputs rejected: PASS");

console.log("\nTEAM COMPETITIVENESS TESTS: PASS");
