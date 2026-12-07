import assert from "node:assert/strict";

import {
  calculateWaiverDeadline,
} from "../../src/lib/play-gm/calculateWaiverDeadline";

import {
  calculateLatestWaiverPlacementDate,
} from "../../src/lib/play-gm/calculateLatestWaiverPlacementDate";

assert.equal(
  calculateWaiverDeadline("2026-11-20"),
  "2026-11-24"
);

console.log("Offseason weekends excluded: PASS");

assert.equal(
  calculateWaiverDeadline("2026-12-24"),
  "2026-12-29"
);

console.log("Christmas excluded: PASS");

assert.equal(
  calculateWaiverDeadline("2026-12-31"),
  "2027-01-05"
);

console.log("New Year holiday excluded: PASS");

assert.equal(
  calculateWaiverDeadline("2027-06-04"),
  "2027-06-06"
);

console.log("In-season weekends included: PASS");

assert.equal(
  calculateWaiverDeadline("2026-11-20", false),
  "2026-11-22"
);

console.log("Legacy calendar supported: PASS");

assert.equal(
  calculateLatestWaiverPlacementDate(
    "2026-11-18",
    "2026-11-24"
  ),
  "2026-11-20"
);

console.log("Latest placement respects weekends: PASS");

assert.equal(
  calculateLatestWaiverPlacementDate(
    "2026-11-21",
    "2026-11-23"
  ),
  null
);

console.log("Insufficient placement time rejected: PASS");

console.log("OFFSEASON WAIVER CALENDAR TESTS: PASS");
