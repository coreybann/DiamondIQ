import assert from "node:assert/strict";
import { evaluateWaiverWindow } from "../../src/lib/play-gm/evaluateWaiverWindow";
import type { GMDFARecord } from "../../src/lib/play-gm/dfaTypes";

const pending: GMDFARecord = {
  id: "waiver-test-1",
  playerId: 100,
  teamId: 147,
  designationDate: "2026-12-11",
  resolutionDeadline: "2026-12-18",
  status: "pending",
  waiverStartDate: null,
  waiverDeadline: null,
  resolvedDate: null,
  acquiringTeamId: null,
  salaryMillionsAtDesignation: 8,
};

const waived: GMDFARecord = {
  ...pending,
  status: "on-waivers",
  waiverStartDate: "2026-12-12",
  waiverDeadline: "2026-12-14",
};

const before = structuredClone(waived);

const notStarted = evaluateWaiverWindow(
  pending, "2026-12-11"
);

assert.equal(notStarted.status, "not-started");
assert.equal(notStarted.canSubmitClaim, false);
assert.equal(notStarted.readyForResolution, false);

console.log("Pending DFA unavailable for claims: PASS");

const opening = evaluateWaiverWindow(
  waived, "2026-12-12"
);

assert.equal(opening.status, "open");
assert.equal(opening.daysRemaining, 2);
assert.equal(opening.canSubmitClaim, true);
assert.equal(opening.readyForResolution, false);

console.log("Opening waiver day recognized: PASS");

const finalDay = evaluateWaiverWindow(
  waived, "2026-12-13"
);

assert.equal(finalDay.daysRemaining, 1);
assert.equal(finalDay.canSubmitClaim, true);

console.log("Final claim day recognized: PASS");

const deadline = evaluateWaiverWindow(
  waived, "2026-12-14"
);

assert.equal(deadline.status, "closed");
assert.equal(deadline.daysRemaining, 0);
assert.equal(deadline.canSubmitClaim, false);
assert.equal(deadline.readyForResolution, true);

console.log("Claims closed on waiver deadline: PASS");

const expired = evaluateWaiverWindow(
  waived, "2026-12-15"
);

assert.equal(expired.daysRemaining, -1);
assert.equal(expired.canSubmitClaim, false);
assert.equal(expired.readyForResolution, true);

console.log("Expired waiver window recognized: PASS");

const overdue = evaluateWaiverWindow(
  waived, "2026-12-19"
);

assert.equal(overdue.dfaDaysRemaining, -1);
assert.equal(overdue.canSubmitClaim, false);
assert.equal(overdue.readyForResolution, true);

console.log("Overdue DFA remains eligible for resolution: PASS");

for (const status of [
  "claimed",
  "outrighted",
  "released",
  "traded",
] as const) {
  const resolved = evaluateWaiverWindow(
    {
      ...waived,
      status,
      resolvedDate: "2026-12-14",
    },
    "2026-12-15"
  );

  assert.equal(resolved.status, "resolved");
  assert.equal(resolved.canSubmitClaim, false);
  assert.equal(resolved.readyForResolution, false);

  console.log(`Resolved ${status} record excluded: PASS`);
}

assert.throws(
  () => evaluateWaiverWindow(
    {
      ...waived,
      waiverDeadline: null,
    },
    "2026-12-13"
  ),
  /Missing waiver window dates/
);

console.log("Missing waiver dates rejected: PASS");

assert.throws(
  () => evaluateWaiverWindow(
    {
      ...waived,
      waiverDeadline: "2026-12-16",
    },
    "2026-12-13"
  ),
  /Invalid waiver claim deadline/
);

console.log("Incorrect claim deadline rejected: PASS");

assert.throws(
  () => evaluateWaiverWindow(
    {
      ...waived,
      waiverStartDate: "2026-12-17",
      waiverDeadline: "2026-12-19",
    },
    "2026-12-17"
  ),
  /Waiver window exceeds DFA boundaries/
);

console.log("Waiver window exceeding DFA deadline rejected: PASS");

assert.throws(
  () => evaluateWaiverWindow(
    waived, "2026-12-11"
  ),
  /Current date precedes waiver placement/
);

console.log("Date before waiver placement rejected: PASS");

assert.throws(
  () => evaluateWaiverWindow(
    {
      ...waived,
      resolvedDate: "2026-12-13",
    },
    "2026-12-13"
  ),
  /Invalid unresolved waiver record/
);

console.log("Inconsistent unresolved record rejected: PASS");

assert.throws(
  () => evaluateWaiverWindow(
    {
      ...pending,
      waiverStartDate: "2026-12-12",
    },
    "2026-12-12"
  ),
  /Invalid pending waiver record/
);

console.log("Inconsistent pending record rejected: PASS");

assert.deepEqual(waived, before);

console.log("Original waiver record preserved: PASS");

console.log("\nWAIVER WINDOW COMPARISON");

console.table([
  notStarted,
  opening,
  finalDay,
  deadline,
  expired,
  overdue,
].map(entry => ({
  date: entry.currentDate,
  status: entry.status,
  daysRemaining: entry.daysRemaining,
  canSubmitClaim: entry.canSubmitClaim,
  readyForResolution: entry.readyForResolution,
  dfaDaysRemaining: entry.dfaDaysRemaining,
})));

console.log("\nWAIVER WINDOW EVALUATION TESTS: PASS");
