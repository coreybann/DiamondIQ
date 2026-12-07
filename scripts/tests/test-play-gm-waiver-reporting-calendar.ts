import assert from "node:assert/strict";
import { getWaiverReportingPeriod } from "../../src/lib/play-gm/getWaiverReportingPeriod";

const getPeriod = getWaiverReportingPeriod;

const openingDates = [
  "2026-03-26",
  "2027-03-25",
  "2028-03-30",
];

assert.equal(
  getPeriod("2026-12-14", openingDates),
  "2026-02-11"
);

console.log("Offseason reporting period calculated: PASS");

assert.equal(
  getPeriod("2027-01-01", openingDates),
  "2026-02-11"
);

console.log("Restrictions carried into next calendar year: PASS");

assert.equal(
  getPeriod("2027-02-09", openingDates),
  "2026-02-11"
);

console.log("Previous reporting period preserved before reset: PASS");

assert.equal(
  getPeriod("2027-02-10", openingDates),
  "2027-02-10"
);

console.log("Annual reporting period reset calculated: PASS");

assert.equal(
  getPeriod("2027-07-15", openingDates),
  "2027-02-10"
);

console.log("Regular season reporting period calculated: PASS");

assert.equal(
  getPeriod("2028-02-15", openingDates),
  "2027-02-10"
);

console.log("Previous reporting period preserved during leap year: PASS");

assert.equal(
  getPeriod("2028-02-16", openingDates),
  "2028-02-16"
);

console.log("Leap year reporting period reset calculated: PASS");

assert.equal(
  getPeriod("2027-06-01", [...openingDates].reverse()),
  "2027-02-10"
);

console.log("Opening date order does not affect result: PASS");

assert.throws(
  () => getPeriod("2027-06-01", [
    "2027-02-30",
  ]),
  /Invalid championship season start date/
);

console.log("Invalid opening date rejected: PASS");

assert.throws(
  () => getPeriod("2027-06-01", [
    "2027-03-25",
    "2027-03-26",
  ]),
  /Multiple reporting dates/
);

console.log("Duplicate season opening dates rejected: PASS");

assert.throws(
  () => getPeriod("2027-06-01", [
    "2026-03-26",
  ]),
  /Current season reporting date is missing/
);

console.log("Missing current season calendar rejected: PASS");

assert.throws(
  () => getPeriod("2027-06-01", []),
  /No applicable spring training reporting date/
);

console.log("Empty opening calendar rejected: PASS");

const before = [...openingDates];

getPeriod("2027-06-01", openingDates);

assert.deepEqual(openingDates, before);

console.log("Original season calendar preserved: PASS");

console.log("\nWAIVER REPORTING CALENDAR TESTS: PASS");
