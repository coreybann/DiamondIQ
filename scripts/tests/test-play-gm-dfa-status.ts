import assert from "node:assert/strict";
import { evaluateDFAStatus } from "../../src/lib/play-gm/evaluateDFAStatus";
import type { GMDFARecord } from "../../src/lib/play-gm/dfaTypes";

const record: GMDFARecord = {
  id: "dfa-test-1",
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

const before = structuredClone(record);

const initial = evaluateDFAStatus(
  record, "2026-12-11"
);

assert.equal(initial.elapsedDays, 0);
assert.equal(initial.daysRemaining, 7);
assert.equal(initial.urgency, "normal");

console.log("Initial designation status correct: PASS");

const normal = evaluateDFAStatus(
  record, "2026-12-15"
);

assert.equal(normal.daysRemaining, 3);
assert.equal(normal.approachingDeadline, false);
assert.equal(normal.urgency, "normal");

console.log("Normal resolution window recognized: PASS");

const urgent = evaluateDFAStatus(
  record, "2026-12-16"
);

assert.equal(urgent.daysRemaining, 2);
assert.equal(urgent.approachingDeadline, true);
assert.equal(urgent.urgency, "urgent");

console.log("Two-day urgency threshold recognized: PASS");

const finalDay = evaluateDFAStatus(
  record, "2026-12-17"
);

assert.equal(finalDay.daysRemaining, 1);
assert.equal(finalDay.approachingDeadline, true);
assert.equal(finalDay.requiresImmediateAction, false);

console.log("Final day before deadline recognized: PASS");

const deadline = evaluateDFAStatus(
  record, "2026-12-18"
);

assert.equal(deadline.daysRemaining, 0);
assert.equal(deadline.deadlineReached, true);
assert.equal(deadline.requiresImmediateAction, true);
assert.equal(deadline.overdue, false);
assert.equal(deadline.urgency, "deadline");

console.log("Resolution deadline correctly enforced: PASS");

const overdue = evaluateDFAStatus(
  record, "2026-12-19"
);

assert.equal(overdue.daysRemaining, -1);
assert.equal(overdue.overdue, true);
assert.equal(overdue.requiresImmediateAction, true);
assert.equal(overdue.urgency, "overdue");

console.log("Overdue designation identified: PASS");

const onWaivers = evaluateDFAStatus(
  {
    ...record,
    status: "on-waivers",
    waiverStartDate: "2026-12-15",
    waiverDeadline: "2026-12-17",
  },
  "2026-12-16"
);

assert.equal(onWaivers.unresolved, true);
assert.equal(onWaivers.urgency, "urgent");

console.log("Players on waivers remain unresolved: PASS");

for (const status of [
  "claimed",
  "outrighted",
  "released",
  "traded",
] as const) {
  const resolved = evaluateDFAStatus(
    {
      ...record,
      status,
      resolvedDate: "2026-12-17",
    },
    "2026-12-20"
  );

  assert.equal(resolved.unresolved, false);
  assert.equal(resolved.overdue, false);
  assert.equal(resolved.requiresImmediateAction, false);
  assert.equal(resolved.urgency, "resolved");

  console.log(`Resolved ${status} record excluded: PASS`);
}

assert.throws(
  () => evaluateDFAStatus(record, "2026-12-10"),
  /Current date precedes DFA designation/
);

console.log("Date before designation rejected: PASS");

assert.throws(
  () => evaluateDFAStatus(record, "2026-02-30"),
  /Invalid DFA evaluation date/
);

console.log("Invalid evaluation date rejected: PASS");

assert.throws(
  () => evaluateDFAStatus(
    {
      ...record,
      resolutionDeadline: "2026-12-20",
    },
    "2026-12-15"
  ),
  /Invalid DFA resolution deadline/
);

console.log("Incorrect resolution deadline rejected: PASS");

assert.deepEqual(record, before);

console.log("Original DFA record preserved: PASS");

console.log("\nDFA STATUS COMPARISON");

console.table([
  initial,
  normal,
  urgent,
  finalDay,
  deadline,
  overdue,
].map(result => ({
  date: result.currentDate,
  elapsedDays: result.elapsedDays,
  daysRemaining: result.daysRemaining,
  urgency: result.urgency,
  immediateAction: result.requiresImmediateAction,
})));

console.log("\nDFA STATUS EVALUATION TESTS: PASS");
