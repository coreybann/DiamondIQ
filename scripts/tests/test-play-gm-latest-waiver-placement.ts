import assert from "node:assert/strict";
import {
  calculateLatestWaiverPlacementDate,
} from "../../src/lib/play-gm/calculateLatestWaiverPlacementDate";
import {
  calculateDFADeadline,
} from "../../src/lib/play-gm/calculateDFADeadline";
import {
  calculateWaiverDeadline,
} from "../../src/lib/play-gm/calculateWaiverDeadline";

function pass(label: string) {
  console.log(label + ": PASS");
}

const calculate = calculateLatestWaiverPlacementDate;

assert.equal(
  calculate("2026-11-14", "2026-11-21"),
  "2026-11-18"
);
pass("Standard latest waiver placement date calculated");

assert.equal(
  calculate("2027-01-28", "2027-02-04"),
  "2027-02-02"
);
pass("Month boundary correctly handled");

assert.equal(
  calculate("2026-12-29", "2027-01-08"),
  "2027-01-06"
);
pass("Year boundary correctly handled");

const holidayDeadline =
  calculateDFADeadline("2026-12-23");

assert.equal(holidayDeadline, "2027-01-07");

assert.equal(
  calculate("2026-12-23", holidayDeadline),
  "2027-01-05"
);
pass("Holiday-adjusted DFA deadline respected");

assert.equal(
  calculate("2028-02-24", "2028-03-02"),
  "2028-02-29"
);
pass("Leap year correctly handled");

assert.equal(
  calculate("2027-01-11", "2027-01-13"),
  "2027-01-11"
);
pass("Minimum available waiver window supported");

assert.equal(
  calculate("2027-01-10", "2027-01-11"),
  null
);
pass("Insufficient waiver window detected");

assert.equal(
  calculate("2027-01-10", "2027-01-10"),
  null
);
pass("Same-day resolution deadline prevents waiver placement");

const latest = calculate(
  "2026-11-14",
  "2026-11-21"
)!;

assert.equal(
  calculateWaiverDeadline(latest),
  "2026-11-20"
);
pass("Latest placement completes within DFA deadline");

assert.ok(
  calculateWaiverDeadline("2026-11-19") >
  "2026-11-21"
);
pass("Placement after latest date exceeds DFA deadline");

assert.throws(
  () => calculate("2027-01-12", "2027-01-10"),
  /Invalid DFA resolution deadline/
);
pass("Reversed calendar dates rejected");

assert.throws(
  () => calculate("2027-02-30", "2027-03-07"),
  /Invalid DFA calendar date/
);
pass("Invalid designation date rejected");

assert.throws(
  () => calculate("2027-02-20", "2027-02-30"),
  /Invalid DFA calendar date/
);
pass("Invalid resolution deadline rejected");

console.log("\nLATEST WAIVER PLACEMENT TESTS: PASS");
