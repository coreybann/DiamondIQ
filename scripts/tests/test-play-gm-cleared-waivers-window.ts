import assert from "node:assert/strict";
import type { GMDFARecord } from "../../src/lib/play-gm/dfaTypes";
import { evaluateWaiverWindow } from "../../src/lib/play-gm/evaluateWaiverWindow";
import { evaluateDFAStatus } from "../../src/lib/play-gm/evaluateDFAStatus";

const record: GMDFARecord = {
  id: "cleared-waivers-test",
  playerId: 100,
  teamId: 147,
  designationDate: "2026-12-11",
  resolutionDeadline: "2026-12-18",
  status: "cleared-waivers",
  waiverStartDate: "2026-12-12",
  waiverDeadline: "2026-12-14",
  resolvedDate: null,
  acquiringTeamId: null,
  salaryMillionsAtDesignation: 8,
};

const before = structuredClone(record);

const cleared = evaluateWaiverWindow(
  record, "2026-12-14"
);

assert.equal(cleared.status, "cleared");

console.log("Cleared-waivers status recognized: PASS");

assert.equal(cleared.canSubmitClaim, false);

console.log("Additional waiver claims prevented: PASS");

assert.equal(cleared.readyForResolution, false);

console.log("Duplicate waiver resolution prevented: PASS");

assert.equal(cleared.daysRemaining, 0);

console.log("Completed waiver window correctly displayed: PASS");

const dfa = evaluateDFAStatus(
  record, "2026-12-14"
);

assert.equal(dfa.unresolved, true);

console.log("Cleared-waivers DFA remains unresolved: PASS");

assert.equal(dfa.daysRemaining, 4);

console.log("Remaining DFA deadline preserved: PASS");

const deadline = evaluateDFAStatus(
  record, "2026-12-18"
);

assert.equal(deadline.requiresImmediateAction, true);

console.log("DFA deadline enforcement preserved: PASS");

const overdue = evaluateDFAStatus(
  record, "2026-12-19"
);

assert.equal(overdue.overdue, true);

console.log("Overdue cleared-waivers player detected: PASS");

assert.throws(
  () => evaluateWaiverWindow(record, "2026-12-13"),
  /cannot clear waivers before the claim deadline/
);

console.log("Premature waiver clearance rejected: PASS");

assert.throws(
  () => evaluateWaiverWindow(
    { ...record, waiverDeadline: null },
    "2026-12-14"
  ),
  /Missing waiver window dates/
);

console.log("Missing waiver dates rejected: PASS");

assert.throws(
  () => evaluateWaiverWindow(
    { ...record, waiverDeadline: "2026-12-16" },
    "2026-12-15"
  ),
  /Invalid waiver claim deadline/
);

console.log("Invalid waiver deadline rejected: PASS");

assert.throws(
  () => evaluateWaiverWindow(
    { ...record, acquiringTeamId: 111 },
    "2026-12-14"
  ),
  /Invalid unresolved waiver record/
);

console.log("Inconsistent ownership resolution rejected: PASS");

const later = evaluateWaiverWindow(
  record, "2026-12-17"
);

assert.equal(later.status, "cleared");
assert.equal(later.canSubmitClaim, false);
assert.equal(later.readyForResolution, false);

console.log("Cleared status preserved on subsequent days: PASS");

assert.deepEqual(record, before);

console.log("Original DFA record preserved: PASS");

console.log("\nCLEARED WAIVERS WINDOW TESTS: PASS");
