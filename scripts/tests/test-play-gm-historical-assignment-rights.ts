import assert from "node:assert/strict";
import type {
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";
import {
  evaluateHistoricalAssignmentRights,
} from "../../src/lib/play-gm/evaluateHistoricalAssignmentRights";
import {
  reconstructPlayerServiceTime,
} from "../../src/lib/play-gm/reconstructPlayerServiceTime";

const player = {
  id: 100,
  name: "Test Player",
  assignmentRights: {
    majorLeagueServiceDays: null,
    previousCareerOutrights: null,
    priorSeasonSuperTwo: null,
  },
} as GMPlayer;

const reference = "2026-11-14";

const previous = {
  transactionId: 1,
  playerId: 100,
  date: "2025-06-01",
};

function evaluate(
  subject = player,
  history = [] as typeof previous[],
  estimate: ReturnType<
    typeof reconstructPlayerServiceTime
  > | null = null
) {
  return evaluateHistoricalAssignmentRights(
    subject,
    history,
    estimate,
    reference
  );
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const unknown = evaluate();

assert.equal(
  unknown.rights.canAssignWithoutConsentOrElection,
  false
);
assert.equal(unknown.rights.requiresReview, true);
pass("Unknown assignment rights protected");

const documented = evaluate(player, [previous]);

assert.equal(documented.documentedPreviousOutrights, 1);
assert.equal(documented.rights.canElectFreeAgency, true);
assert.equal(
  documented.verifiedAssignmentRights.previousCareerOutrights,
  null
);
pass("Documented outright establishes election eligibility");

assert.equal(
  documented.rights.outrightHistoryKnown,
  false
);
pass("Incomplete career history remains unknown");

assert.equal(
  evaluate(player, [previous, previous])
    .documentedPreviousOutrights,
  1
);
pass("Duplicate outright evidence prevented");

assert.equal(
  evaluate(player, [{
    ...previous,
    playerId: 200,
  }]).documentedPreviousOutrights,
  0
);
pass("Other player history excluded");

assert.equal(
  evaluate(player, [{
    ...previous,
    date: "2026-12-01",
  }]).documentedPreviousOutrights,
  0
);
pass("Future outright evidence excluded");

const verified = {
  ...player,
  assignmentRights: {
    majorLeagueServiceDays: 860,
    previousCareerOutrights: 0,
    priorSeasonSuperTwo: false,
  },
};

assert.equal(
  evaluate(verified).rights.requiresConsent,
  true
);
pass("Verified consent rights preserved");

const conflict = evaluate(verified, [previous]);

assert.equal(conflict.conflictingOutrightEvidence, true);
assert.equal(conflict.rights.requiresReview, true);
assert.equal(
  conflict.rights.canAssignWithoutConsentOrElection,
  false
);
pass("Conflicting historical evidence flagged");

const estimate = reconstructPlayerServiceTime(
  [{
    id: 1,
    date: "2026-03-01",
    typeCode: "SE",
    toTeam: { id: 147 },
  }],
  [{
    season: 2026,
    firstDate: "2026-04-01",
    lastDate: "2026-09-30",
  }],
  reference
);

const estimated = evaluate(player, [], estimate);

assert.equal(estimated.estimatedServiceDays, 172);
assert.equal(
  estimated.verifiedAssignmentRights.majorLeagueServiceDays,
  null
);
assert.equal(estimated.rights.requiresConsent, null);
pass("Estimated service never becomes verified service");

const unrestricted = {
  ...player,
  assignmentRights: {
    majorLeagueServiceDays: 100,
    previousCareerOutrights: 0,
    priorSeasonSuperTwo: false,
  },
};

assert.equal(
  evaluate(unrestricted)
    .rights.canAssignWithoutConsentOrElection,
  true
);
pass("Verified unrestricted assignment recognized");

assert.throws(
  () => evaluate(player, [], {
    ...estimate,
    referenceDate: "2026-11-15",
  }),
  /Service estimate reference date mismatch/
);
pass("Mismatched service evidence rejected");

const before = structuredClone(player);

evaluate(player, [previous], estimate);

assert.deepEqual(player, before);
pass("Original player preserved");

console.log("\nHISTORICAL ASSIGNMENT RIGHTS TESTS: PASS");
