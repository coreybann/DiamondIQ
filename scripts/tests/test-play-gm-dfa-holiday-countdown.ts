import assert from "node:assert/strict";
import type { GMDFARecord } from "../../src/lib/play-gm/dfaTypes";
import { calculateDFADeadline } from "../../src/lib/play-gm/calculateDFADeadline";
import { evaluateDFAStatus } from "../../src/lib/play-gm/evaluateDFAStatus";

function evaluate(
  designationDate: string,
  currentDate: string,
  status: GMDFARecord["status"] = "pending"
) {
  const record: GMDFARecord = {
    id: "test-dfa",
    playerId: 100,
    teamId: 147,
    designationDate,
    resolutionDeadline:
      calculateDFADeadline(designationDate),
    status,
    waiverStartDate: null,
    waiverDeadline: null,
    resolvedDate: null,
    acquiringTeamId: null,
    salaryMillionsAtDesignation: 8,
  };

  return evaluateDFAStatus(record, currentDate);
}

const cases = [
  ["2026-12-11", "2026-12-11", 0, 7, "normal"],
  ["2026-12-11", "2026-12-16", 5, 2, "urgent"],
  ["2026-12-11", "2026-12-18", 7, 0, "deadline"],
  ["2026-12-11", "2026-12-19", 8, -1, "overdue"],
  ["2026-12-20", "2026-12-24", 4, 3, "normal"],
  ["2026-12-20", "2026-12-25", 4, 3, "normal"],
  ["2026-12-20", "2026-12-31", 4, 3, "normal"],
  ["2026-12-20", "2027-01-01", 4, 3, "normal"],
  ["2026-12-20", "2027-01-02", 5, 2, "urgent"],
  ["2026-12-20", "2027-01-03", 6, 1, "urgent"],
  ["2026-12-20", "2027-01-04", 7, 0, "deadline"],
  ["2026-12-20", "2027-01-05", 8, -1, "overdue"],
  ["2026-12-24", "2027-01-01", 0, 7, "normal"],
  ["2026-12-28", "2027-01-01", 0, 7, "normal"],
  ["2026-12-28", "2027-01-02", 1, 6, "normal"],
] as const;

for (const [
  designation,
  current,
  elapsed,
  remaining,
  urgency,
] of cases) {
  const result = evaluate(designation, current);

  assert.equal(result.elapsedDays, elapsed);
  assert.equal(result.daysRemaining, remaining);
  assert.equal(result.urgency, urgency);

  console.log(
    `${designation} through ${current}: PASS`
  );
}

const holidayUrgency = evaluate(
  "2026-12-18",
  "2026-12-28"
);

assert.equal(holidayUrgency.daysRemaining, 1);
assert.equal(holidayUrgency.approachingDeadline, true);
assert.equal(holidayUrgency.requiresImmediateAction, false);

console.log("Holiday urgency preserved without premature action: PASS");

const overdueHoliday = evaluate(
  "2026-12-17",
  "2026-12-25"
);

assert.equal(overdueHoliday.overdue, true);
assert.equal(overdueHoliday.requiresImmediateAction, true);
assert.equal(overdueHoliday.urgency, "overdue");

console.log("Expired deadline remains overdue during holidays: PASS");

const resolved = evaluate(
  "2026-12-20",
  "2027-01-05",
  "claimed"
);

assert.equal(resolved.urgency, "resolved");
assert.equal(resolved.requiresImmediateAction, false);
assert.equal(resolved.overdue, false);

console.log("Resolved records remain exempt from urgency: PASS");

const cleared = evaluate(
  "2026-12-20",
  "2027-01-04",
  "cleared-waivers"
);

assert.equal(cleared.unresolved, true);
assert.equal(cleared.requiresImmediateAction, true);

console.log("Cleared waivers still require final disposition: PASS");

assert.throws(
  () => evaluate("2026-12-20", "2026-12-19"),
  /Current date precedes DFA designation/
);

console.log("Pre-designation evaluation rejected: PASS");

console.log("\nDFA HOLIDAY COUNTDOWN TESTS: PASS");
