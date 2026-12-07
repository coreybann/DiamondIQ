import assert from "node:assert/strict";
import type { GMPlayer } from "../../src/lib/play-gm/universeTypes";
import {
  evaluateDeferredOutrightElection,
} from "../../src/lib/play-gm/evaluateDeferredOutrightElection";

function check(
  label: string,
  service: number | null,
  outrights: number | null,
  superTwo: boolean | null,
  expected: [
    boolean | null,
    boolean | null,
    boolean | null
  ]
) {
  const player = {
    id: 100,
    assignmentRights: {
      majorLeagueServiceDays: service,
      previousCareerOutrights: outrights,
      priorSeasonSuperTwo: superTwo,
    },
  } as GMPlayer;

  const before = structuredClone(player);

  const result = evaluateDeferredOutrightElection(player);

  assert.deepEqual(
    [
      result.canElectImmediately,
      result.requiresConsent,
      result.canElectAfterSeason,
    ],
    expected,
    label
  );

  assert.deepEqual(player, before);

  console.log(`${label}: PASS`);
}

check("First unrestricted outright",
  100, 0, false, [false, false, false]);

check("Super Two first outright",
  450, 0, true, [true, false, false]);

check("Super Two repeat outright",
  450, 1, true, [true, false, true]);

check("Below three-year threshold",
  515, 0, false, [false, false, false]);

check("Three-year election threshold",
  516, 0, false, [true, false, true]);

check("Below five-year consent threshold",
  859, 0, false, [true, false, true]);

check("Five-year consent threshold",
  860, 0, false, [true, true, true]);

check("Repeat outright with limited service",
  50, 1, false, [true, false, true]);

check("Unknown service with previous outright",
  null, 1, false, [true, null, true]);

check("Unknown career outright history",
  100, null, false, [null, false, null]);

check("Unknown Super Two status",
  450, 0, null, [null, false, false]);

check("Completely unknown assignment rights",
  null, null, null, [null, null, null]);

check("Three years with unknown outright history",
  516, null, null, [true, false, true]);

console.log("\nDEFERRED OUTRIGHT ELECTION TESTS: PASS");
