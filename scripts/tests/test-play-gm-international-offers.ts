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


import {
  submitInternationalSigningOffer,
  withdrawInternationalSigningOffer,
  getPendingInternationalOffers,
} from "../../src/lib/play-gm/internationalSigningOffers";

import {
  getOrganizationInternationalBonusPool,
  getInternationalBonusPoolRemaining,
} from "../../src/lib/play-gm/internationalBonusPools";

function pool(universe: GMUniverse, teamId = 1) {
  return getOrganizationInternationalBonusPool(
    universe,
    teamId
  );
}

const submitted = submitInternationalSigningOffer(
  initialized,
  1,
  prospectId,
  2
);

const firstOffer =
  submitted.internationalFreeAgency!.offers[0];

assert.equal(firstOffer.status, "pending");
assert.equal(firstOffer.bonusMillions, 2);
assert.equal(firstOffer.teamId, 1);
assert.equal(firstOffer.prospectId, prospectId);
pass("International signing offer submitted");

assert.equal(
  firstOffer.offeredDate,
  initialized.currentDate
);
assert.equal(firstOffer.decisionDate, null);
pass("Offer submission date recorded");

assert.equal(
  pool(submitted).committedBonusMillions,
  2
);
pass("Signing bonus funds reserved immediately");

assert.equal(
  getInternationalBonusPoolRemaining(pool(submitted)),
  4
);
pass("Remaining bonus pool reduced by commitment");

assert.equal(
  pool(submitted).spentBonusMillions,
  0
);
pass("Pending offer does not count as completed spending");

assert.throws(() =>
  submitInternationalSigningOffer(
    submitted,
    1,
    prospectId,
    3
  )
);
pass("Duplicate pending offer rejected");

const anotherId =
  resources.discoveredProspectIds[1];

assert.throws(() =>
  submitInternationalSigningOffer(
    submitted,
    1,
    anotherId,
    4.001
  )
);
pass("Multiple offers cannot exceed available funds");

const multiple = submitInternationalSigningOffer(
  submitted,
  1,
  anotherId,
  4
);

assert.equal(
  pool(multiple).committedBonusMillions,
  6
);
pass("Organization may reserve funds across multiple prospects");

const exempt = submitInternationalSigningOffer(
  multiple,
  1,
  resources.discoveredProspectIds[2],
  0.01
);

assert.equal(
  pool(exempt).committedBonusMillions,
  6
);
pass("Exempt offer requires no bonus pool commitment");

const competition = structuredClone(submitted);

const secondResources =
  getInternationalScoutingResources(competition, 2);

if (
  !secondResources.discoveredProspectIds.includes(
    prospectId
  )
) {
  secondResources.discoveredProspectIds.push(
    prospectId
  );
}

const competing = submitInternationalSigningOffer(
  competition,
  2,
  prospectId,
  3
);

assert.equal(
  getPendingInternationalOffers(
    competing,
    prospectId
  ).length,
  2
);
pass("Multiple organizations may compete for one prospect");

assert.equal(
  getPendingInternationalOffers(
    competing,
    prospectId
  )[0].teamId,
  2
);
pass("Competing offers ranked by signing bonus");

assert.equal(
  pool(competing, 1).committedBonusMillions,
  2
);

assert.equal(
  pool(competing, 2).committedBonusMillions,
  3
);
pass("Competing organizations maintain independent commitments");

assert.throws(() =>
  withdrawInternationalSigningOffer(
    competing,
    2,
    firstOffer.id
  )
);
pass("Organization cannot withdraw another team's offer");

assert.throws(() =>
  withdrawInternationalSigningOffer(
    competing,
    1,
    "unknown-offer"
  )
);
pass("Unknown offer withdrawal rejected");

const withdrawn = withdrawInternationalSigningOffer(
  competing,
  1,
  firstOffer.id
);

const withdrawnOffer =
  withdrawn.internationalFreeAgency!.offers.find(
    offer => offer.id === firstOffer.id
  )!;

assert.equal(withdrawnOffer.status, "withdrawn");
assert.equal(
  withdrawnOffer.decisionDate,
  withdrawn.currentDate
);
pass("Withdrawal status and date recorded");

assert.equal(
  pool(withdrawn).committedBonusMillions,
  0
);
pass("Withdrawn offer releases committed funds");

assert.equal(
  getInternationalBonusPoolRemaining(pool(withdrawn)),
  6
);
pass("Withdrawn funds become available again");

assert.equal(
  pool(withdrawn, 2).committedBonusMillions,
  3
);
pass("Withdrawal does not affect competing organizations");

assert.equal(
  getPendingInternationalOffers(
    withdrawn,
    prospectId
  ).length,
  1
);
pass("Withdrawn offers excluded from active competition");

assert.throws(() =>
  withdrawInternationalSigningOffer(
    withdrawn,
    1,
    firstOffer.id
  )
);
pass("Repeated withdrawal rejected");

const replacement = submitInternationalSigningOffer(
  withdrawn,
  1,
  prospectId,
  3.5
);

const replacementOffer =
  replacement.internationalFreeAgency!.offers.find(
    offer =>
      offer.teamId === 1 &&
      offer.status === "pending"
  )!;

assert.notEqual(
  replacementOffer.id,
  firstOffer.id
);
pass("Replacement offer receives unique identifier");

assert.equal(
  pool(replacement).committedBonusMillions,
  3.5
);
pass("Replacement offer reserves updated bonus amount");

assert.equal(
  getPendingInternationalOffers(
    replacement,
    prospectId
  )[0].id,
  replacementOffer.id
);
pass("Improved offer becomes leading financial offer");

const accepted = structuredClone(submitted);

accepted.internationalFreeAgency!
  .offers[0].status = "accepted";

assert.throws(() =>
  withdrawInternationalSigningOffer(
    accepted,
    1,
    firstOffer.id
  )
);
pass("Accepted offer cannot be withdrawn");

const corrupted = structuredClone(submitted);

pool(corrupted).committedBonusMillions = 0;

assert.throws(() =>
  withdrawInternationalSigningOffer(
    corrupted,
    1,
    firstOffer.id
  )
);
pass("Missing financial commitment prevents withdrawal");

const closed = structuredClone(submitted);

closed.internationalFreeAgency!.status = "completed";

assert.throws(() =>
  withdrawInternationalSigningOffer(
    closed,
    1,
    firstOffer.id
  )
);
pass("Completed signing period rejects withdrawal");

const exemptOffer =
  exempt.internationalFreeAgency!.offers.find(
    offer => offer.bonusMillions === 0.01
  )!;

const exemptWithdrawn =
  withdrawInternationalSigningOffer(
    exempt,
    1,
    exemptOffer.id
  );

assert.equal(
  pool(exemptWithdrawn).committedBonusMillions,
  6
);
pass("Exempt offer withdrawal preserves other commitments");

assert.deepEqual(
  replacement.players,
  initialized.players
);

assert.deepEqual(
  replacement.teams,
  initialized.teams
);
pass("Pending offers do not alter professional rosters or payroll");

assert.deepEqual(
  replacement.internationalFreeAgency!.prospects,
  initialized.internationalFreeAgency!.prospects
);
pass("Pending offers do not change prospect ownership");

assert.deepEqual(initialized, snapshot);
pass("Original universe preserved");

console.log();
console.log(
  "SIGNING OFFER CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL SIGNING OFFERS: PASS");
