import assert from "node:assert/strict";
import {
  calculateWaiverDeadline,
  WAIVER_CLAIM_DAYS,
} from "../../src/lib/play-gm/calculateWaiverDeadline";

assert.equal(WAIVER_CLAIM_DAYS, 2);

console.log("Two-day waiver claim window: PASS");

const cases = [
  ["2026-12-12", "2026-12-15", "Standard waiver deadline"],
  ["2026-11-29", "2026-12-01", "Month transition"],
  ["2026-12-30", "2027-01-04", "Year transition"],
  ["2027-02-27", "2027-03-02", "Non-leap year"],
  ["2028-02-27", "2028-02-29", "Leap day deadline"],
  ["2028-02-28", "2028-03-01", "Leap year transition"],
  ["2027-03-13", "2027-03-15", "Daylight saving transition"],
];

for (const [start, expected, label] of cases) {
  assert.equal(
    calculateWaiverDeadline(start),
    expected
  );

  console.log(`${label}: PASS`);
}

const invalidDates = [
  "",
  "2026-13-01",
  "2026-02-30",
  "2027-02-29",
  "2026-11-31",
  "12/12/2026",
  "2026-12-12T00:00:00Z",
];

for (const date of invalidDates) {
  assert.throws(
    () => calculateWaiverDeadline(date),
    /Invalid waiver start date/
  );

  console.log(
    `Invalid date rejected (${date || "empty"}): PASS`
  );
}

console.log("\nWAIVER DEADLINE COMPARISON");

console.table(
  cases.map(([start, expected, label]) => ({
    scenario: label,
    waiverStartDate: start,
    waiverDeadline: calculateWaiverDeadline(start),
    expected,
  }))
);

console.log("\nWAIVER DEADLINE TESTS: PASS");
