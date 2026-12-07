import assert from "node:assert/strict";
import {
  calculateDFADeadline,
  DFA_RESOLUTION_DAYS,
} from "../../src/lib/play-gm/calculateDFADeadline";

assert.equal(DFA_RESOLUTION_DAYS, 7);

console.log("Seven-day resolution constant preserved: PASS");

const cases = [
  ["2026-12-11", "2026-12-18", "Standard deadline"],
  ["2026-12-17", "2026-12-24", "Deadline before holiday period"],
  ["2026-12-18", "2027-01-02", "Holiday exclusion begins"],
  ["2026-12-19", "2027-01-03", "Partial December countdown"],
  ["2026-12-24", "2027-01-08", "Full holiday exclusion"],
  ["2026-12-25", "2027-01-08", "Christmas designation"],
  ["2026-12-28", "2027-01-08", "Holiday period designation"],
  ["2026-12-31", "2027-01-08", "New Year's Eve designation"],
  ["2027-01-01", "2027-01-08", "New Year's Day designation"],
  ["2027-01-02", "2027-01-09", "Normal countdown resumes"],
  ["2027-01-28", "2027-02-04", "Month transition"],
  ["2028-02-25", "2028-03-03", "Leap year transition"],
  ["2027-02-25", "2027-03-04", "Non-leap year transition"],
  ["2027-06-11", "2027-06-18", "Regular season deadline"],
  ["2035-12-24", "2036-01-08", "Future simulated season"],
];

for (const [start, expected, label] of cases) {
  assert.equal(
    calculateDFADeadline(start),
    expected,
    label
  );

  console.log(`${label}: PASS`);
}

for (const invalid of [
  "",
  "invalid",
  "2027-02-29",
  "2026-02-30",
  "2026-13-01",
  "2026-00-01",
  "2026-12-32",
  "2026-12-1",
  "2026-12-11T00:00:00Z",
]) {
  assert.throws(
    () => calculateDFADeadline(invalid),
    /Invalid designation date/
  );
}

console.log("Invalid designation dates rejected: PASS");

assert.equal(
  calculateDFADeadline("2026-12-24"),
  calculateDFADeadline("2026-12-24")
);

console.log("Deadline calculation deterministic: PASS");

console.log("\nDFA DEADLINE TESTS: PASS");
