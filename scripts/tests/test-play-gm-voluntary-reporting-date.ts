import assert from "node:assert/strict";
import {
  calculateVoluntaryReportingDate,
  VOLUNTARY_REPORTING_LEAD_DAYS,
} from "../../src/lib/play-gm/calculateVoluntaryReportingDate";

const calculate = calculateVoluntaryReportingDate;

assert.equal(VOLUNTARY_REPORTING_LEAD_DAYS, 43);

console.log("Reporting lead-day constant correct: PASS");

assert.equal(
  calculate("2027-03-25"),
  "2027-02-10"
);

console.log("Standard reporting date calculated: PASS");

assert.equal(
  calculate("2028-03-30"),
  "2028-02-16"
);

console.log("Leap year reporting date calculated: PASS");

assert.equal(
  calculate("2027-04-01"),
  "2027-02-17"
);

console.log("April opening date supported: PASS");

assert.equal(
  calculate("2027-01-15"),
  "2026-12-03"
);

console.log("Calendar year transition supported: PASS");

assert.equal(
  calculate("2035-03-29"),
  "2035-02-14"
);

console.log("Future simulated season supported: PASS");

for (const date of [
  "2026-03-26",
  "2027-03-25",
  "2028-03-30",
  "2029-03-29",
  "2030-03-28",
]) {
  const reportingDate = calculate(date);

  const difference =
    (Date.parse(date) - Date.parse(reportingDate)) /
    86400000;

  assert.equal(difference, 43);
}

console.log("Exact 43-day interval preserved across seasons: PASS");

for (const date of [
  "",
  "invalid",
  "2027-02-29",
  "2027-02-30",
  "2027-13-01",
  "2027-00-01",
  "2027-3-25",
  "2027-03-25T00:00:00Z",
]) {
  assert.throws(
    () => calculate(date),
    /Invalid championship season start date/
  );
}

console.log("Invalid championship season dates rejected: PASS");

assert.equal(
  calculate("2027-03-25"),
  calculate("2027-03-25")
);

console.log("Reporting date calculation deterministic: PASS");

console.log("\nVOLUNTARY REPORTING DATE TESTS: PASS");
