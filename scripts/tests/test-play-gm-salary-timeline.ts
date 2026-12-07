import assert from "node:assert/strict";
import {
  isVerifiedSalaryEligible
} from "../../src/lib/play-gm/isVerifiedSalaryEligible";

const record = {
  season: 2027,
  signing_date: "2026-11-24",
  source_date: "2026-11-24",
  salary_basis: "base_salary",
};

assert.equal(
  isVerifiedSalaryEligible(record, 2027, "2026-11-14"),
  false
);
console.log("Earlier franchise protected: PASS");

assert.equal(
  isVerifiedSalaryEligible(record, 2027, "2026-11-24"),
  true
);
console.log("Signing date eligibility: PASS");

assert.equal(
  isVerifiedSalaryEligible(record, 2027, "2026-11-28"),
  true
);
console.log("Later franchise eligibility: PASS");

assert.equal(
  isVerifiedSalaryEligible(record, 2028, "2027-11-28"),
  false
);
console.log("Incorrect contract season rejected: PASS");

assert.equal(
  isVerifiedSalaryEligible(
    { ...record, salary_basis: "aav" },
    2027,
    "2026-11-28"
  ),
  false
);
console.log("AAV rejected as base salary: PASS");

assert.equal(
  isVerifiedSalaryEligible(
    { ...record, source_date: "2026-11-30" },
    2027,
    "2026-11-28"
  ),
  false
);
console.log("Future salary reports rejected: PASS");

assert.equal(
  isVerifiedSalaryEligible(record, 2027, "2026-11-31"),
  false
);
console.log("Invalid calendar date rejected: PASS");

console.log("\nALL SALARY TIMELINE TESTS PASSED");
