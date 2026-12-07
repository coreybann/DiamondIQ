import assert from "node:assert/strict";

import {
  calculateSeasonServiceTime,
  countEligibleServiceDates,
  MLB_SERVICE_DAYS_PER_YEAR,
} from "../../src/lib/play-gm/calculateSeasonServiceTime";

let passed = 0;

function pass(message: string) {
  passed++;
  console.log(`${message}: PASS`);
}

assert.equal(MLB_SERVICE_DAYS_PER_YEAR, 172);

pass("MLB service-year threshold established");

const rookie =
  calculateSeasonServiceTime(0, 172);

assert.equal(rookie.totalServiceDays, 172);
assert.equal(rookie.serviceYears, 1);
assert.equal(rookie.remainingServiceDays, 0);

pass("Full MLB service year credited");

const fullSeason =
  calculateSeasonServiceTime(0, 187);

assert.equal(fullSeason.creditedServiceDays, 172);

pass("Annual service credit capped at 172 days");

const partial =
  calculateSeasonServiceTime(172, 85);

assert.equal(partial.totalServiceDays, 257);
assert.equal(partial.serviceYears, 1);
assert.equal(partial.remainingServiceDays, 85);

pass("Partial service years accumulate correctly");

const minorLeague =
  calculateSeasonServiceTime(100, 0);

assert.equal(minorLeague.totalServiceDays, 100);

pass("No eligible roster days means no additional service");

const arbitration =
  calculateSeasonServiceTime(344, 172);

assert.equal(arbitration.totalServiceDays, 516);

assert.equal(
  arbitration.classification,
  "arbitration-service-threshold"
);

pass("Standard three-year arbitration threshold reached");

const preArbitration =
  calculateSeasonServiceTime(344, 171);

assert.equal(
  preArbitration.classification,
  "pre-arbitration"
);

assert.equal(
  preArbitration.daysUntilArbitrationThreshold,
  1
);

pass("Arbitration threshold cannot be reached prematurely");

const freeAgency =
  calculateSeasonServiceTime(860, 172);

assert.equal(freeAgency.totalServiceDays, 1032);

assert.equal(
  freeAgency.classification,
  "free-agency-service-threshold"
);

pass("Standard six-year free agency threshold reached");

const beforeFreeAgency =
  calculateSeasonServiceTime(860, 171);

assert.equal(
  beforeFreeAgency.daysUntilFreeAgencyThreshold,
  1
);

pass("Remaining service days before free agency calculated");

const unknown =
  calculateSeasonServiceTime(null, 172);

assert.equal(unknown.totalServiceDays, null);
assert.equal(unknown.classification, "unknown");
assert.equal(unknown.creditedServiceDays, 172);

pass("Unknown historical service time remains unknown");

let cumulative = 0;

for (let season = 2027; season <= 2032; season++) {
  cumulative =
    calculateSeasonServiceTime(
      cumulative,
      185
    ).totalServiceDays!;
}

assert.equal(cumulative, 1032);

pass("Service time accumulates across six simulated seasons");

const dates = [
  "2027-03-20",
  "2027-03-25",
  "2027-03-25",
  "2027-03-26",
  "2027-09-26",
  "2027-10-01",
];

const snapshot = [...dates];

assert.equal(
  countEligibleServiceDates(
    dates,
    "2027-03-25",
    "2027-09-26"
  ),
  3
);

pass("Only unique eligible regular-season dates counted");

assert.equal(
  countEligibleServiceDates(
    ["2027-03-01", "2027-10-15"],
    "2027-03-25",
    "2027-09-26"
  ),
  0
);

pass("Spring Training and postseason dates excluded");

assert.equal(
  countEligibleServiceDates(
    [],
    "2027-03-25",
    "2027-09-26"
  ),
  0
);

pass("Empty service-time observations supported");

assert.throws(() =>
  calculateSeasonServiceTime(-1, 172)
);

assert.throws(() =>
  calculateSeasonServiceTime(0, -1)
);

assert.throws(() =>
  calculateSeasonServiceTime(0, 367)
);

assert.throws(() =>
  calculateSeasonServiceTime(0, 1.5)
);

pass("Invalid service-time values rejected");

assert.throws(() =>
  countEligibleServiceDates(
    ["2027-02-30"],
    "2027-03-25",
    "2027-09-26"
  )
);

pass("Invalid observation dates rejected");

assert.throws(() =>
  countEligibleServiceDates(
    [],
    "2027-09-26",
    "2027-03-25"
  )
);

pass("Reversed regular-season calendar rejected");

assert.throws(() =>
  countEligibleServiceDates(
    [],
    "2027-03-25",
    "2028-09-26"
  )
);

pass("Cross-season service-time calendar rejected");

assert.deepEqual(dates, snapshot);

pass("Original service-time observations preserved");

assert.deepEqual(
  JSON.parse(JSON.stringify(freeAgency)),
  freeAgency
);

pass("Service-time calculations survive save serialization");

console.log();
console.log(`ALL ${passed} SERVICE TIME CHECKS PASSED`);
