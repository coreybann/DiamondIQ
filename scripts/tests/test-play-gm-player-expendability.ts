import assert from "node:assert/strict";
import { evaluatePlayerExpendability } from "../../src/lib/play-gm/evaluatePlayerExpendability";
import type { GMPlayer } from "../../src/lib/play-gm/universeTypes";

const base: GMPlayer = {
  id: 100,
  name: "Test Player",
  age: 29,
  position: "RP",
  bats: "R",
  throws: "R",
  organizationId: 147,
  rosterStatus: "40-man",
  onFortyMan: true,
  onActiveRoster: false,
  salaryMillions: 1,
  salaryType: "listed",
  contractStatus: "Under contract",
  prospectProjectionScore: null,
  prospectDevelopmentScore: null,
};

const star = evaluatePlayerExpendability(
  { ...base, name: "Established Star", salaryMillions: 25 },
  5
);

const veteran = evaluatePlayerExpendability(
  {
    ...base,
    name: "Declining Veteran",
    age: 36,
    salaryMillions: 8,
  },
  -0.5
);

const replacement = evaluatePlayerExpendability(
  { ...base, name: "Replacement-Level Player" },
  0
);

const prospect = evaluatePlayerExpendability(
  {
    ...base,
    name: "Top Prospect",
    age: 22,
    salaryMillions: 0.8,
    prospectProjectionScore: 95,
    prospectDevelopmentScore: 90,
  },
  0
);

const unknown = evaluatePlayerExpendability(
  { ...base, name: "Missing Projection" },
  null
);

assert.ok(
  veteran.expendabilityScore > star.expendabilityScore
);
console.log("Established stars valued above declining veterans: PASS");

assert.ok(
  veteran.expendabilityScore > replacement.expendabilityScore
);
console.log("Declining veterans more expendable than replacement players: PASS");

assert.ok(
  replacement.expendabilityScore > prospect.expendabilityScore
);
console.log("High-value prospects receive protection: PASS");

assert.ok(
  unknown.expendabilityScore < replacement.expendabilityScore
);
console.log("Missing projections handled conservatively: PASS");

assert.equal(unknown.projectionKnown, false);
console.log("Missing projection correctly identified: PASS");

const young = evaluatePlayerExpendability(
  { ...base, age: 23 },
  0
);

const old = evaluatePlayerExpendability(
  { ...base, age: 35 },
  0
);

assert.ok(old.expendabilityScore > young.expendabilityScore);
console.log("Age influences expendability: PASS");

const cheap = evaluatePlayerExpendability(
  { ...base, salaryMillions: 0.8 },
  0.5
);

const expensive = evaluatePlayerExpendability(
  { ...base, salaryMillions: 15 },
  0.5
);

assert.ok(
  expensive.expendabilityScore > cheap.expendabilityScore
);
console.log("Salary inefficiency influences expendability: PASS");

const unknownSalary = evaluatePlayerExpendability(
  {
    ...base,
    salaryMillions: null,
    salaryType: "unknown",
  },
  0
);

assert.equal(unknownSalary.salaryKnown, false);
assert.equal(unknownSalary.scores.salaryEfficiency, 25);
console.log("Unknown salary handled conservatively: PASS");

const developmentProspect = evaluatePlayerExpendability(
  {
    ...base,
    prospectProjectionScore: 30,
    prospectDevelopmentScore: 90,
  },
  0
);

assert.equal(developmentProspect.futureValue, 90);
console.log("Prospect development value recognized: PASS");

const results = [
  star,
  veteran,
  replacement,
  prospect,
  unknown,
  young,
  old,
  cheap,
  expensive,
  unknownSalary,
  developmentProspect,
];

for (const result of results) {
  assert.ok(Number.isFinite(result.expendabilityScore));
  assert.ok(result.expendabilityScore >= 0);
  assert.ok(result.expendabilityScore <= 100);
}

console.log("All expendability scores remain within bounds: PASS");

assert.throws(
  () => evaluatePlayerExpendability(base, NaN),
  /Invalid projected WAR/
);

assert.throws(
  () => evaluatePlayerExpendability(base, Infinity),
  /Invalid projected WAR/
);

console.log("Invalid performance projections rejected: PASS");

const before = structuredClone(base);

evaluatePlayerExpendability(base, 1);

assert.deepEqual(base, before);
console.log("Original player information preserved: PASS");

console.log("\nPLAYER EXPENDABILITY RANKINGS");

console.table(
  [star, veteran, replacement, prospect, unknown]
    .sort(
      (a, b) =>
        b.expendabilityScore - a.expendabilityScore
    )
    .map(result => ({
      player: result.playerName,
      age: result.age,
      projectedWAR: result.projectedWar,
      salary: result.salaryMillions,
      futureValue: result.futureValue,
      expendability: result.expendabilityScore,
    }))
);

console.log("\nPLAYER EXPENDABILITY TESTS: PASS");
