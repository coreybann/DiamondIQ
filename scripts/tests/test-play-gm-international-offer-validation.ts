import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  initializeInternationalSigningPeriod,
} from "../../src/lib/play-gm/internationalSigningCalendar";

import {
  generateInternationalProspects,
} from "../../src/lib/play-gm/generateInternationalProspects";

import {
  initializeInternationalBonusPools,
} from "../../src/lib/play-gm/internationalBonusPools";

import {
  initializeInternationalScoutingResources,
  getInternationalScoutingResources,
} from "../../src/lib/play-gm/internationalScoutingResources";

import {
  validateInternationalSigningOffer,
} from "../../src/lib/play-gm/validateInternationalSigningOffer";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const seed = "international-offer-validation";

const world: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2027-01-15",
  currentDate: "2027-01-15",
  season: 2027,
  teams: Array.from({ length: 30 }, (_, index) => ({
    id: index + 1,
    name: "Team " + (index + 1),
    abbreviation: "T" + (index + 1),
    playerIds: [],
    payrollMillions: 100,
    payrollKnown: true,
  })),
  players: [],
  transactions: [],
};

const generated = generateInternationalProspects(
  initializeInternationalSigningPeriod(world),
  seed
);

const initialized =
  initializeInternationalScoutingResources(
    initializeInternationalBonusPools(generated),
    seed
  );

const snapshot = structuredClone(initialized);

const resources =
  getInternationalScoutingResources(initialized, 1);

const prospectId =
  resources.discoveredProspectIds[0];

function validate(
  bonus: number,
  universe = initialized,
  teamId = 1,
  targetId = prospectId
) {
  return validateInternationalSigningOffer(
    universe,
    teamId,
    targetId,
    bonus
  );
}

const valid = validate(1);

assert.equal(valid.valid, true);
assert.equal(valid.reason, null);
assert.equal(valid.bonusPoolChargeMillions, 1);
assert.equal(valid.remainingPoolMillions, 6);
pass("Valid international signing offer approved");

assert.equal(validate(6).valid, true);
pass("Offer using entire remaining pool approved");

assert.equal(validate(6.001).valid, false);
pass("Offer exceeding bonus pool rejected");

assert.equal(validate(0.01).valid, true);
assert.equal(
  validate(0.01).bonusPoolChargeMillions,
  0
);
pass("Exempt signing bonus approved");

assert.equal(
  validate(0.010001).bonusPoolChargeMillions,
  0.010001
);
pass("Bonus above exemption threshold charged in full");

assert.equal(validate(0).valid, false);
pass("Zero-dollar offer rejected");

assert.equal(validate(-1).valid, false);
pass("Negative bonus rejected");

assert.equal(validate(NaN).valid, false);
pass("Nonfinite bonus rejected");

assert.equal(validate(Infinity).valid, false);
pass("Infinite bonus rejected");

assert.equal(validate(0.1000001).valid, false);
pass("Fractional-dollar bonus rejected");

assert.equal(
  validate(1, initialized, 999).valid,
  false
);
pass("Unknown organization rejected");

assert.equal(
  validate(1, initialized, 1, -1).valid,
  false
);
pass("Unknown prospect rejected");

const hidden =
  initialized.internationalFreeAgency!.prospects.find(
    prospect =>
      !resources.discoveredProspectIds.includes(
        prospect.id
      )
  )!;

assert.equal(
  validate(1, initialized, 1, hidden.id).valid,
  false
);
pass("Undiscovered prospect rejected");

const scheduled = structuredClone(initialized);

scheduled.currentDate = "2027-01-14";
scheduled.internationalFreeAgency!.status = "scheduled";

assert.equal(validate(1, scheduled).valid, false);
pass("Offer before signing period rejected");

const expired = structuredClone(initialized);
expired.currentDate = "2027-12-16";

assert.equal(validate(1, expired).valid, false);
pass("Offer after signing deadline rejected");

const closed = structuredClone(initialized);
closed.internationalFreeAgency!.status = "completed";

assert.equal(validate(1, closed).valid, false);
pass("Completed signing period rejects offers");

const signed = structuredClone(initialized);

const signedProspect =
  signed.internationalFreeAgency!.prospects.find(
    prospect => prospect.id === prospectId
  )!;

signedProspect.status = "signed";
signedProspect.signingOrganizationId = 2;

assert.equal(validate(1, signed).valid, false);
pass("Already signed prospect rejected");

const committed = structuredClone(initialized);

const pool = committed.internationalFreeAgency!
  .bonusPools.find(entry => entry.teamId === 1)!;

pool.committedBonusMillions = 4;
pool.spentBonusMillions = 1;

assert.equal(
  validate(1, committed).valid,
  true
);
assert.equal(
  validate(1, committed).remainingPoolMillions,
  1
);
pass("Existing commitments and spending reduce available funds");

assert.equal(
  validate(1.001, committed).valid,
  false
);
pass("Offer exceeding uncommitted funds rejected");

pool.committedBonusMillions = 5;

assert.equal(
  validate(0.01, committed).valid,
  true
);
pass("Exempt bonus permitted with exhausted pool");

assert.equal(
  validate(0.011, committed).valid,
  false
);
pass("Nonexempt bonus blocked with exhausted pool");

const pending = structuredClone(initialized);

pending.internationalFreeAgency!.offers.push({
  id: "test-international-offer",
  prospectId,
  teamId: 1,
  offeredDate: pending.currentDate,
  bonusMillions: 1,
  status: "pending",
  decisionDate: null,
});

assert.equal(validate(1, pending).valid, false);
pass("Duplicate pending organization offer rejected");

const competing = structuredClone(pending);

const secondResources =
  getInternationalScoutingResources(competing, 2);

if (
  !secondResources.discoveredProspectIds.includes(
    prospectId
  )
) {
  secondResources.discoveredProspectIds.push(
    prospectId
  );
}

assert.equal(
  validate(1, competing, 2).valid,
  true
);
pass("Competing organization may submit an offer");

const accepted = structuredClone(competing);

accepted.internationalFreeAgency!
  .offers[0].status = "accepted";

assert.equal(
  validate(1, accepted, 2).valid,
  false
);
pass("Accepted offer prevents further competition");

const rejected = structuredClone(pending);

rejected.internationalFreeAgency!
  .offers[0].status = "rejected";

assert.equal(validate(1, rejected).valid, true);
pass("Rejected offer permits renewed negotiation");

const withdrawn = structuredClone(pending);

withdrawn.internationalFreeAgency!
  .offers[0].status = "withdrawn";

assert.equal(validate(1, withdrawn).valid, true);
pass("Withdrawn offer permits replacement offer");

const missingPool = structuredClone(initialized);

missingPool.internationalFreeAgency!.bonusPools =
  missingPool.internationalFreeAgency!.bonusPools.filter(
    entry => entry.teamId !== 1
  );

assert.equal(validate(1, missingPool).valid, false);
pass("Missing organization bonus pool rejected");

const missingResources = structuredClone(initialized);

missingResources.internationalFreeAgency!
  .scoutingResources = [];

assert.equal(
  validate(1, missingResources).valid,
  false
);
pass("Missing scouting resources rejected");

assert.deepEqual(initialized, snapshot);
pass("Offer validation never mutates universe");

console.log();
console.log(
  "OFFER VALIDATION CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL OFFER VALIDATION: PASS");
