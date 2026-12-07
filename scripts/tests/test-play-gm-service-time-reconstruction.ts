import assert from "node:assert/strict";
import {
  reconstructPlayerServiceTime,
  type GMServiceSeasonCalendar,
} from "../../src/lib/play-gm/reconstructPlayerServiceTime";
import type {
  GMServiceTimeTransaction,
} from "../../src/lib/play-gm/classifyServiceTimeTransaction";

const calendar: GMServiceSeasonCalendar = {
  season: 2026,
  firstDate: "2026-04-01",
  lastDate: "2026-09-30",
};

function enter(
  id: number,
  date: string
): GMServiceTimeTransaction {
  return {
    id,
    date,
    typeCode: "CU",
    fromTeam: { id: 531 },
    toTeam: { id: 147 },
  };
}

function leave(
  id: number,
  date: string
): GMServiceTimeTransaction {
  return {
    id,
    date,
    typeCode: "OPT",
    fromTeam: { id: 147 },
    toTeam: { id: 531 },
  };
}

function calculate(
  transactions: GMServiceTimeTransaction[],
  calendars = [calendar],
  reference = "2026-11-14"
) {
  return reconstructPlayerServiceTime(
    transactions,
    calendars,
    reference
  );
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const full = calculate([
  enter(1, "2026-03-25"),
]);

assert.equal(full.annualService[0].rosterDays, 183);
assert.equal(full.estimatedServiceDays, 172);
pass("Annual service cap enforced");

const partial = calculate([
  enter(1, "2026-09-01"),
]);

assert.equal(partial.estimatedServiceDays, 30);
pass("Partial season calculated");

const optioned = calculate([
  enter(1, "2026-04-01"),
  leave(2, "2026-04-11"),
]);

assert.equal(optioned.estimatedServiceDays, 10);
pass("Option interrupts service");

const recalled = calculate([
  enter(1, "2026-04-01"),
  leave(2, "2026-04-11"),
  enter(3, "2026-09-21"),
]);

assert.equal(recalled.estimatedServiceDays, 20);
pass("Recall resumes service");

const injured = calculate([
  enter(1, "2026-03-25"),
  {
    id: 2,
    date: "2026-05-01",
    typeCode: "SC",
    toTeam: { id: 147 },
    description: "Placed on the 60-day injured list.",
  },
]);

assert.equal(injured.estimatedServiceDays, 172);
pass("MLB injured-list service preserved");

const cutoff = calculate(
  [
    enter(1, "2026-04-01"),
    leave(2, "2026-04-20"),
  ],
  [calendar],
  "2026-04-10"
);

assert.equal(cutoff.estimatedServiceDays, 10);
pass("Reference date prevents future service");

const offseason = calculate([
  enter(1, "2026-10-01"),
]);

assert.equal(offseason.estimatedServiceDays, 0);
pass("Offseason service excluded");

const duplicate = enter(1, "2026-09-01");

assert.equal(
  calculate([duplicate, duplicate]).estimatedServiceDays,
  30
);

pass("Duplicate transactions prevented");

assert.throws(
  () => calculate([
    duplicate,
    enter(1, "2026-09-02"),
  ]),
  /Conflicting service-time transactions/
);

pass("Conflicting transactions rejected");

const ambiguous = calculate([
  enter(1, "2026-04-01"),
  {
    id: 2,
    date: "2026-06-01",
    typeCode: "SC",
    toTeam: { id: 147 },
    description: "Roster status changed.",
  },
]);

assert.equal(ambiguous.requiresReview, true);
assert.equal(ambiguous.estimateComplete, false);
pass("Ambiguous transactions flagged");

const missing = calculate([
  enter(1, "2025-04-01"),
]);

assert.equal(missing.requiresReview, true);
pass("Missing season calendar flagged");

const unknown = calculate([]);

assert.equal(unknown.requiresReview, true);
pass("Unknown initial roster status protected");

const shortened = calculate(
  [enter(1, "2020-08-01")],
  [{
    season: 2020,
    firstDate: "2020-07-23",
    lastDate: "2020-09-27",
  }],
  "2020-11-01"
);

assert.equal(
  shortened.annualService[0].estimatedServiceDays,
  null
);

assert.equal(shortened.requiresReview, true);
pass("Shortened 2020 season flagged");

assert.throws(
  () => calculate([], [calendar, calendar]),
  /Invalid service-time season calendar/
);

pass("Duplicate season calendars rejected");

assert.throws(
  () => calculate([enter(1, "2026-02-30")]),
  /Invalid service-time date/
);

pass("Invalid transaction dates rejected");

const original = [
  enter(1, "2026-04-01"),
  leave(2, "2026-04-11"),
];

const before = structuredClone(original);

calculate(original);

assert.deepEqual(original, before);
pass("Original transaction history preserved");

assert.equal(full.officialServiceTime, false);
pass("Estimated service distinguished from official service");

const openingEligible = calculate(
  [
    enter(1, "2026-01-01"),
    leave(2, "2026-03-01"),
  ],
  [{
    ...calendar,
    openingRosterEligible: true,
  }]
);

assert.equal(openingEligible.estimatedServiceDays, 172);
pass("Opening roster restores service eligibility");

const openingIneligible = calculate(
  [enter(1, "2026-03-01")],
  [{
    ...calendar,
    openingRosterEligible: false,
  }]
);

assert.equal(openingIneligible.estimatedServiceDays, 0);
pass("Opening roster prevents incorrect carryover");

const openingRecall = calculate(
  [
    enter(1, "2026-03-01"),
    enter(2, "2026-09-01"),
  ],
  [{
    ...calendar,
    openingRosterEligible: false,
  }]
);

assert.equal(openingRecall.estimatedServiceDays, 30);
pass("Later recall overrides opening roster status");

const full2020 = calculate(
  [enter(1, "2020-07-23")],
  [{
    season: 2020,
    firstDate: "2020-07-23",
    lastDate: "2020-09-27",
  }],
  "2020-11-01"
);

assert.equal(full2020.estimatedServiceDays, 172);
assert.equal(full2020.requiresReview, false);
pass("Full 2020 season receives full service credit");

console.log("\nSERVICE TIME RECONSTRUCTION TESTS: PASS");
