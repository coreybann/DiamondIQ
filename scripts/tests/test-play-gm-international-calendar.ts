import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  createInternationalSigningCalendar,
  validateInternationalSigningCalendar,
  getInternationalSigningYear,
  initializeInternationalSigningPeriod,
  synchronizeInternationalSigningCalendar,
  isInternationalSigningPeriodOpen,
  archiveInternationalSigningPeriod,
  advanceInternationalSigningCalendar,
} from "../../src/lib/play-gm/internationalSigningCalendar";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const world: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-20",
  currentDate: "2026-12-20",
  season: 2027,
  teams: [],
  players: [],
  transactions: [],
};

const snapshot = structuredClone(world);

const calendar =
  createInternationalSigningCalendar(2027);

assert.equal(calendar.signingPeriodStart, "2027-01-15");
assert.equal(calendar.signingPeriodEnd, "2027-12-15");
pass("Annual signing calendar generated");

assert.throws(() =>
  createInternationalSigningCalendar(2027.5)
);
pass("Invalid signing year rejected");

assert.throws(() =>
  validateInternationalSigningCalendar({
    ...calendar,
    signingPeriodStart: "2027-02-30",
  })
);
pass("Invalid calendar date rejected");

assert.throws(() =>
  validateInternationalSigningCalendar({
    ...calendar,
    signingPeriodStart: "2028-01-15",
  })
);
pass("Calendar year mismatch rejected");

assert.throws(() =>
  validateInternationalSigningCalendar({
    ...calendar,
    signingPeriodEnd: "2027-01-01",
  })
);
pass("Reversed signing period rejected");

assert.equal(getInternationalSigningYear(world), 2027);
pass("December offseason identifies upcoming signing year");

assert.equal(
  getInternationalSigningYear({
    ...world,
    currentDate: "2027-11-15",
    season: 2028,
  }),
  2027
);
pass("Signing year independent of championship season");

const scheduled =
  initializeInternationalSigningPeriod(world);

assert.equal(
  scheduled.internationalFreeAgency!.status,
  "scheduled"
);
pass("Upcoming signing period scheduled");

assert.equal(
  isInternationalSigningPeriodOpen(scheduled),
  false
);
pass("Early signing blocked");

assert.equal(
  initializeInternationalSigningPeriod(scheduled),
  scheduled
);
pass("Repeated initialization is idempotent");

const opened =
  synchronizeInternationalSigningCalendar({
    ...scheduled,
    currentDate: "2027-01-15",
  });

assert.equal(
  opened.internationalFreeAgency!.status,
  "open"
);
pass("Signing period opens automatically");

assert.equal(
  isInternationalSigningPeriodOpen(opened),
  true
);
pass("Opening day signings permitted");

const lateOpening =
  synchronizeInternationalSigningCalendar({
    ...scheduled,
    currentDate: "2027-02-01",
  });

assert.equal(
  lateOpening.internationalFreeAgency!.status,
  "open"
);
pass("Existing saves can enter an active signing period");

const deadline = {
  ...opened,
  currentDate: "2027-12-15",
  season: 2028,
};

assert.equal(
  isInternationalSigningPeriodOpen(deadline),
  true
);
pass("Final signing day remains inclusive");

assert.throws(() =>
  archiveInternationalSigningPeriod(opened)
);
pass("Active signing period cannot be archived");

const closingWorld = structuredClone(deadline);

closingWorld.internationalFreeAgency!.prospects.push({
  id: 9000001,
  name: "Unsigned Prospect",
  country: "Venezuela",
  birthDate: "2010-04-01",
  position: "SS",
  bats: "R",
  throws: "R",
  signingYear: 2027,
  overallPotential: 60,
  currentAbility: 25,
  expectedBonusMillions: 1,
  status: "available",
  signingOrganizationId: null,
});

closingWorld.internationalFreeAgency!.offers.push({
  id: "pending-offer",
  prospectId: 9000001,
  teamId: 147,
  offeredDate: "2027-12-15",
  bonusMillions: 1,
  status: "pending",
  decisionDate: null,
});

closingWorld.internationalFreeAgency!.bonusPools.push({
  teamId: 147,
  initialPoolMillions: 5,
  acquiredPoolMillions: 0,
  transferredPoolMillions: 0,
  committedBonusMillions: 1,
  spentBonusMillions: 2,
  source: "simulated",
});

closingWorld.currentDate = "2027-12-16";

const closed =
  synchronizeInternationalSigningCalendar(closingWorld);

const period = closed.internationalFreeAgency!;

assert.equal(period.status, "completed");
pass("Signing period closes after deadline");

assert.equal(period.completedDate, "2027-12-16");
pass("Completion date recorded");

assert.equal(period.prospects[0].status, "unsigned");
pass("Remaining prospects marked unsigned");

assert.equal(period.offers[0].status, "expired");
pass("Unresolved offers expire");

assert.equal(period.offers[0].decisionDate, "2027-12-16");
pass("Offer expiration date recorded");

assert.equal(period.bonusPools[0].committedBonusMillions, 0);
pass("Expired commitments released");

assert.equal(period.bonusPools[0].spentBonusMillions, 2);
pass("Historical spending preserved");

assert.equal(isInternationalSigningPeriodOpen(closed), false);
pass("Closed signing period rejects signings");

const archived =
  archiveInternationalSigningPeriod(closed);

assert.equal(archived.internationalFreeAgency, undefined);
pass("Completed signing period cleared");

assert.equal(
  archived.internationalFreeAgencyHistory!
    .completedPeriods.length,
  1
);
pass("Signing class archived");

const next =
  advanceInternationalSigningCalendar(closingWorld);

assert.equal(
  next.internationalFreeAgency!.signingYear,
  2028
);
pass("Next annual signing period initialized");

assert.equal(
  next.internationalFreeAgency!.status,
  "scheduled"
);
pass("Next signing period awaits opening");

assert.equal(
  next.internationalFreeAgencyHistory!
    .completedPeriods[0].signingYear,
  2027
);
pass("Previous signing class retained");

assert.equal(
  advanceInternationalSigningCalendar(next),
  next
);
pass("Repeated calendar processing is idempotent");

assert.deepEqual(world, snapshot);
pass("Original universe preserved");

console.log();
console.log("CALENDAR CHECKS: " + passed + "/" + passed + " PASS");
console.log("INTERNATIONAL SIGNING CALENDAR: PASS");
