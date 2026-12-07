import assert from "node:assert/strict";
import type { GMPlayer } from "../../src/lib/play-gm/universeTypes";
import type {
  GMPlayerAssignmentRights,
} from "../../src/lib/play-gm/playerAssignmentRightsTypes";
import {
  evaluateOutrightAssignmentRights,
} from "../../src/lib/play-gm/evaluateOutrightAssignmentRights";

function player(
  days: number | null,
  outrights: number | null,
  superTwo: boolean | null
): GMPlayer {
  return {
    assignmentRights: {
      majorLeagueServiceDays: days,
      previousCareerOutrights: outrights,
      priorSeasonSuperTwo: superTwo,
    },
  } as GMPlayer;
}

const cases = [
  ["First outright with no MLB service", 0, 0, false,
    false, false, true, false],

  ["Below three-year threshold", 515, 0, false,
    false, false, true, false],

  ["Exactly three years", 516, 0, false,
    false, true, false, false],

  ["Below five-year threshold", 859, 0, false,
    false, true, false, false],

  ["Exactly five years", 860, 0, false,
    true, true, false, false],

  ["Established veteran", 1720, 0, false,
    true, true, false, false],

  ["Previous career outright", 100, 1, false,
    false, true, false, false],

  ["Multiple career outrights", 100, 3, false,
    false, true, false, false],

  ["Prior-season Super Two", 450, 0, true,
    false, true, false, false],

  ["Unknown service time", null, 0, false,
    null, null, false, true],

  ["Unknown outright history", 100, null, false,
    false, null, false, true],

  ["Unknown Super Two status", 450, 0, null,
    false, null, false, true],

  ["All rights information unknown", null, null, null,
    null, null, false, true],

  ["Known veteran rights despite missing history",
    860, null, null,
    true, true, false, false],

  ["Known previous outright despite missing service",
    null, 1, false,
    null, true, false, true],
] as const;

for (const [
  label,
  days,
  outrights,
  superTwo,
  consent,
  election,
  unrestricted,
  review,
] of cases) {
  const result = evaluateOutrightAssignmentRights(
    player(days, outrights, superTwo)
  );

  assert.equal(result.requiresConsent, consent, label);
  assert.equal(result.canElectFreeAgency, election, label);

  assert.equal(
    result.canAssignWithoutConsentOrElection,
    unrestricted,
    label
  );

  assert.equal(result.requiresReview, review, label);

  console.log(`${label}: PASS`);
}

const legacy = evaluateOutrightAssignmentRights(
  {} as GMPlayer
);

assert.equal(legacy.requiresReview, true);
assert.equal(legacy.requiresConsent, null);
assert.equal(legacy.canElectFreeAgency, null);

console.log("Legacy player compatibility: PASS");

for (const value of [-1, 1.5, Infinity, NaN]) {
  assert.throws(
    () => evaluateOutrightAssignmentRights(
      player(value, 0, false)
    ),
    /Invalid player assignment rights data/
  );

  assert.throws(
    () => evaluateOutrightAssignmentRights(
      player(100, value, false)
    ),
    /Invalid player assignment rights data/
  );
}

console.log("Invalid numeric rights data rejected: PASS");

const invalid = player(100, 0, false);

invalid.assignmentRights!.priorSeasonSuperTwo =
  "yes" as unknown as GMPlayerAssignmentRights["priorSeasonSuperTwo"];

assert.throws(
  () => evaluateOutrightAssignmentRights(invalid),
  /Invalid Super Two status/
);

console.log("Invalid Super Two status rejected: PASS");

const original = player(516, 1, false);
const before = structuredClone(original);

evaluateOutrightAssignmentRights(original);

assert.deepEqual(original, before);

console.log("Original player data preserved: PASS");

console.log("\nOUTRIGHT ASSIGNMENT RIGHTS TESTS: PASS");
