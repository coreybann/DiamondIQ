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
} from "../../src/lib/play-gm/internationalSigningOffers";

import {
  evaluateInternationalSigningDecision,
} from "../../src/lib/play-gm/evaluateInternationalSigningDecision";

const decisionWorld = structuredClone(initialized);

decisionWorld.internationalFreeAgency!.prospects.find(
  prospect => prospect.id === prospectId
)!.expectedBonusMillions = 1;

const decisionResources =
  getInternationalScoutingResources(decisionWorld, 2);

if (
  !decisionResources.discoveredProspectIds.includes(
    prospectId
  )
) {
  decisionResources.discoveredProspectIds.push(
    prospectId
  );
}

function evaluate(
  universe: GMUniverse,
  date = universe.currentDate
) {
  return evaluateInternationalSigningDecision(
    { ...universe, currentDate: date },
    prospectId,
    seed
  );
}

assert.equal(
  evaluate(decisionWorld).decision,
  "wait"
);
pass("Prospect without offers waits");

const strong = submitInternationalSigningOffer(
  decisionWorld,
  1,
  prospectId,
  1.5
);

const strongId =
  strong.internationalFreeAgency!.offers[0].id;

assert.equal(evaluate(strong).decision, "wait");
pass("Same-day signing decision deferred");

assert.equal(
  evaluate(strong, "2027-01-16").decision,
  "wait"
);
pass("Prospect receives minimum review period");

const acceptedDecision =
  evaluate(strong, "2027-01-17");

assert.equal(acceptedDecision.decision, "accept");
assert.equal(
  acceptedDecision.acceptedOfferId,
  strongId
);
pass("Competitive bonus accepted after review");

const weak = submitInternationalSigningOffer(
  decisionWorld,
  1,
  prospectId,
  0.5
);

const rejectedDecision =
  evaluate(weak, "2027-01-17");

assert.equal(rejectedDecision.decision, "reject");
assert.equal(rejectedDecision.acceptedOfferId, null);
assert.equal(rejectedDecision.rejectedOfferIds.length, 1);
pass("Below-minimum bonus rejected");

const moderate = submitInternationalSigningOffer(
  decisionWorld,
  1,
  prospectId,
  0.8
);

assert.equal(
  evaluate(moderate, "2027-01-17").decision,
  "wait"
);
pass("Negotiable offer remains under consideration");

assert.equal(
  evaluate(moderate, "2027-01-22").decision,
  "wait"
);
pass("Moderate offer may remain pending after one week");

assert.equal(
  evaluate(moderate, "2027-01-29").decision,
  "accept"
);
pass("Prospect becomes more flexible after extended negotiation");

const competing = submitInternationalSigningOffer(
  strong,
  2,
  prospectId,
  2
);

const competingDecision =
  evaluate(competing, "2027-01-17");

assert.equal(competingDecision.decision, "accept");

assert.equal(
  competingDecision.acceptedOfferId,
  competing.internationalFreeAgency!.offers[1].id
);
pass("Clearly superior competing offer selected");

assert.deepEqual(
  competingDecision.rejectedOfferIds,
  [strongId]
);
pass("Unsuccessful competing offers identified");

const closeCompetition =
  submitInternationalSigningOffer(
    strong,
    2,
    prospectId,
    1.5
  );

const closeDecision =
  evaluate(closeCompetition, "2027-01-17");

assert.equal(closeDecision.decision, "accept");
assert.equal(closeDecision.rejectedOfferIds.length, 1);
pass("Equal financial offers produce one preferred organization");

assert.deepEqual(
  evaluate(closeCompetition, "2027-01-17"),
  closeDecision
);
pass("Player preferences remain deterministic");

const mixed = submitInternationalSigningOffer(
  moderate,
  2,
  prospectId,
  0.5
);

const mixedDecision =
  evaluate(mixed, "2027-01-17");

assert.equal(mixedDecision.decision, "reject");

assert.deepEqual(
  mixedDecision.rejectedOfferIds,
  [mixed.internationalFreeAgency!.offers[1].id]
);
pass("Weak offers rejected without discarding negotiable offers");

const withdrawn = withdrawInternationalSigningOffer(
  strong,
  1,
  strongId
);

assert.equal(
  evaluate(withdrawn, "2027-01-17").decision,
  "wait"
);
pass("Withdrawn offers excluded from player decisions");

const deadlineWorld = {
  ...decisionWorld,
  currentDate: "2027-12-15",
};

const deadlineOffer =
  submitInternationalSigningOffer(
    deadlineWorld,
    1,
    prospectId,
    0.8
  );

assert.equal(
  evaluate(deadlineOffer).decision,
  "accept"
);
pass("Signing deadline overrides normal review period");

const deadlineWeak =
  submitInternationalSigningOffer(
    deadlineWorld,
    1,
    prospectId,
    0.5
  );

assert.equal(
  evaluate(deadlineWeak).decision,
  "reject"
);
pass("Unacceptable deadline offer rejected");

assert.throws(() =>
  evaluate(strong, "2027-12-16")
);
pass("Decision after signing deadline rejected");

assert.throws(() =>
  evaluate(strong, "2027-01-14")
);
pass("Decision before signing period rejected");

const futureOffer = structuredClone(strong);

futureOffer.internationalFreeAgency!
  .offers[0].offeredDate = "2027-01-20";

assert.throws(() =>
  evaluate(futureOffer, "2027-01-17")
);
pass("Future-dated offer rejected");

const invalidBonus = structuredClone(strong);

invalidBonus.internationalFreeAgency!
  .offers[0].bonusMillions = -1;

assert.throws(() =>
  evaluate(invalidBonus, "2027-01-17")
);
pass("Invalid pending bonus rejected");

const duplicate = structuredClone(strong);

duplicate.internationalFreeAgency!.offers.push(
  structuredClone(
    duplicate.internationalFreeAgency!.offers[0]
  )
);

assert.throws(() =>
  evaluate(duplicate, "2027-01-17")
);
pass("Duplicate pending offer rejected");

const signed = structuredClone(strong);

signed.internationalFreeAgency!.prospects.find(
  prospect => prospect.id === prospectId
)!.status = "signed";

assert.throws(() =>
  evaluate(signed, "2027-01-17")
);
pass("Signed prospect cannot make another decision");

const alreadyAccepted = structuredClone(strong);

alreadyAccepted.internationalFreeAgency!
  .offers[0].status = "accepted";

assert.throws(() =>
  evaluate(alreadyAccepted, "2027-01-17")
);
pass("Existing acceptance prevents duplicate decisions");

assert.throws(() =>
  evaluateInternationalSigningDecision(
    decisionWorld,
    -1,
    seed
  )
);
pass("Unknown prospect rejected");

assert.throws(() =>
  evaluateInternationalSigningDecision(
    decisionWorld,
    prospectId,
    ""
  )
);
pass("Missing decision seed rejected");

const decisionSnapshot = structuredClone(competing);

evaluate(competing, "2027-01-17");

assert.deepEqual(competing, decisionSnapshot);
pass("Decision evaluation preserves original universe");

assert.deepEqual(
  competing.players,
  initialized.players
);

assert.deepEqual(
  competing.teams,
  initialized.teams
);
pass("Decision evaluation does not alter rosters or payroll");

assert.deepEqual(initialized, snapshot);
pass("Original initialized universe preserved");

console.log();
console.log(
  "DECISION CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL SIGNING DECISIONS: PASS");
