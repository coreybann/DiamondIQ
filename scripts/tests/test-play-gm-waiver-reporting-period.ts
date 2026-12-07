import assert from "node:assert/strict";
import { selectWaiverReportingPeriod } from "../../src/lib/play-gm/selectWaiverReportingPeriod";

const select = selectWaiverReportingPeriod;

const dates = [
  "2026-02-10",
  "2027-02-12",
  "2028-02-11",
];

assert.equal(
  select("2026-12-14", dates),
  "2026-02-10"
);

console.log("Offseason reporting period preserved: PASS");

assert.equal(
  select("2027-01-01", dates),
  "2026-02-10"
);

console.log("Calendar year transition preserves restrictions: PASS");

assert.equal(
  select("2027-02-11", dates),
  "2026-02-10"
);

console.log("Restrictions preserved until reporting date: PASS");

assert.equal(
  select("2027-02-12", dates),
  "2027-02-12"
);

console.log("Restrictions reset on reporting date: PASS");

assert.equal(
  select("2027-02-13", dates),
  "2027-02-12"
);

console.log("New reporting period preserved after reset: PASS");

assert.equal(
  select("2027-07-15", dates),
  "2027-02-12"
);

console.log("Regular season reporting period selected: PASS");

assert.equal(
  select("2027-10-25", dates),
  "2027-02-12"
);

console.log("Postseason reporting period selected: PASS");

assert.equal(
  select("2028-02-11", dates),
  "2028-02-11"
);

console.log("Future simulated season reset supported: PASS");

assert.equal(
  select("2027-06-01", [...dates].reverse()),
  "2027-02-12"
);

console.log("Reporting date order does not affect selection: PASS");

assert.throws(
  () => select("2027-02-30", dates),
  /Invalid spring training reporting date/
);

console.log("Invalid current date rejected: PASS");

assert.throws(
  () => select("2027-06-01", [
    "2027-02-30",
  ]),
  /Invalid spring training reporting date/
);

console.log("Invalid reporting date rejected: PASS");

assert.throws(
  () => select("2027-06-01", [
    "2027-02-10",
    "2027-02-12",
  ]),
  /Multiple reporting dates/
);

console.log("Duplicate season reporting dates rejected: PASS");

assert.throws(
  () => select("2025-12-01", dates),
  /No applicable spring training reporting date/
);

console.log("Future reporting dates cannot determine current period: PASS");

assert.throws(
  () => select("2028-01-01", [
    "2026-02-10",
    "2028-02-11",
  ]),
  /calendar is outdated/
);

console.log("Outdated reporting calendar rejected: PASS");

assert.throws(
  () => select("2027-06-01", [
    "2026-02-10",
  ]),
  /Current season reporting date is missing/
);

console.log("Missing current season reporting date rejected: PASS");

assert.throws(
  () => select("2027-06-01", []),
  /No applicable spring training reporting date/
);

console.log("Empty reporting calendar rejected: PASS");

const before = [...dates];

select("2027-06-01", dates);

assert.deepEqual(dates, before);

console.log("Original reporting calendar preserved: PASS");

console.log("\nWAIVER REPORTING PERIOD TESTS: PASS");
