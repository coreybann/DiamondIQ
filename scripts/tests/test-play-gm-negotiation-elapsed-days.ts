import assert from "node:assert/strict";
import { calculateNegotiationElapsedDays } from "../../src/lib/play-gm/calculateNegotiationElapsedDays";

assert.equal(
  calculateNegotiationElapsedDays(
    "2026-11-14", "2026-11-14"
  ),
  0
);

console.log("Same-day negotiations: PASS");

assert.equal(
  calculateNegotiationElapsedDays(
    "2026-11-14", "2026-11-15"
  ),
  1
);

console.log("Single-day progression: PASS");

assert.equal(
  calculateNegotiationElapsedDays(
    "2026-11-14", "2026-11-28"
  ),
  14
);

console.log("Multiple-day progression: PASS");

assert.equal(
  calculateNegotiationElapsedDays(
    "2026-11-28", "2026-12-05"
  ),
  7
);

console.log("Month transition: PASS");

assert.equal(
  calculateNegotiationElapsedDays(
    "2026-12-28", "2027-01-04"
  ),
  7
);

console.log("Year transition: PASS");

assert.equal(
  calculateNegotiationElapsedDays(
    "2028-02-28", "2028-03-01"
  ),
  2
);

console.log("Leap year transition: PASS");

assert.equal(
  calculateNegotiationElapsedDays(
    "2027-02-28", "2027-03-01"
  ),
  1
);

console.log("Non-leap year transition: PASS");

assert.throws(() =>
  calculateNegotiationElapsedDays(
    "2026-11-15", "2026-11-14"
  )
);

console.log("Backward calendar movement rejected: PASS");

for (const invalidDate of [
  "2026-02-30",
  "2026-13-01",
  "2026-11-31",
  "2026-2-01",
  "invalid",
  "",
]) {
  assert.throws(() =>
    calculateNegotiationElapsedDays(
      invalidDate, "2026-12-01"
    )
  );

  assert.throws(() =>
    calculateNegotiationElapsedDays(
      "2026-11-14", invalidDate
    )
  );
}

console.log("Invalid calendar dates rejected: PASS");

assert.equal(
  calculateNegotiationElapsedDays(
    "2026-11-01", "2027-03-01"
  ),
  120
);

console.log("Extended offseason negotiations: PASS");

console.log("NEGOTIATION ELAPSED DAYS TESTS: PASS");
