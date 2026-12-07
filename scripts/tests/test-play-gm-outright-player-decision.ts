import assert from "node:assert/strict";
import type { GMPlayer } from "../../src/lib/play-gm/universeTypes";
import {
  validateOutrightPlayerDecision,
  type GMOutrightPlayerDecision,
} from "../../src/lib/play-gm/validateOutrightPlayerDecision";

function player(
  service: number | null,
  outrights: number | null,
  superTwo: boolean | null
): GMPlayer {
  return {
    id: 100,
    assignmentRights: {
      majorLeagueServiceDays: service,
      previousCareerOutrights: outrights,
      priorSeasonSuperTwo: superTwo,
    },
  } as GMPlayer;
}

function check(
  label: string,
  subject: GMPlayer,
  decision: GMOutrightPlayerDecision,
  valid: boolean,
  consent = false,
  deferred = false
) {
  const before = structuredClone(subject);

  const result = validateOutrightPlayerDecision(
    subject,
    decision
  );

  assert.equal(result.valid, valid, label);
  assert.equal(result.grantsAssignmentConsent, consent);
  assert.equal(result.retainsDeferredElection, deferred);
  assert.deepEqual(subject, before);

  console.log(`${label}: PASS`);
}

const unrestricted = player(100, 0, false);
const superTwo = player(450, 0, true);
const arbitration = player(516, 0, false);
const veteran = player(860, 0, false);
const repeat = player(100, 1, false);
const unknown = player(null, null, null);

check(
  "Unrestricted player accepts assignment",
  unrestricted, "accept-assignment", true
);

check(
  "Unrestricted player cannot refuse consent",
  unrestricted, "refuse-consent", false
);

check(
  "Unrestricted player cannot elect free agency",
  unrestricted, "elect-free-agency", false
);

check(
  "Super Two can elect free agency",
  superTwo, "elect-free-agency", true
);

check(
  "First Super Two outright has no deferred election",
  superTwo, "accept-assignment", true
);

check(
  "Three-year player retains deferred election",
  arbitration, "accept-assignment", true, false, true
);

check(
  "Three-year player can elect free agency",
  arbitration, "elect-free-agency", true
);

check(
  "Three-year player cannot refuse consent",
  arbitration, "refuse-consent", false
);

check(
  "Veteran grants consent and retains election",
  veteran, "accept-assignment", true, true, true
);

check(
  "Veteran can refuse consent",
  veteran, "refuse-consent", true
);

check(
  "Veteran can elect free agency",
  veteran, "elect-free-agency", true
);

check(
  "Repeat outright retains deferred election",
  repeat, "accept-assignment", true, false, true
);

check(
  "Repeat outright permits immediate election",
  repeat, "elect-free-agency", true
);

check(
  "Unknown rights prevent assignment acceptance",
  unknown, "accept-assignment", false
);

check(
  "Unknown rights prevent unverified election",
  unknown, "elect-free-agency", false
);

check(
  "Known election right survives unknown service",
  player(null, 1, null),
  "elect-free-agency", true
);

assert.throws(
  () => validateOutrightPlayerDecision(
    veteran,
    "invalid" as GMOutrightPlayerDecision
  ),
  /Invalid outright player decision/
);

console.log("Invalid decision rejected: PASS");

console.log("\nOUTRIGHT PLAYER DECISION TESTS: PASS");
