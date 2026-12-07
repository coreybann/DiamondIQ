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
} from "../../src/lib/play-gm/internationalSigningOffers";

import {
  getOrganizationInternationalBonusPool,
  getInternationalBonusPoolRemaining,
} from "../../src/lib/play-gm/internationalBonusPools";

import {
  executeInternationalSigning,
  validateInternationalOfferCommitments,
} from "../../src/lib/play-gm/executeInternationalSigning";

const signingWorld = structuredClone(initialized);

const target = signingWorld.internationalFreeAgency!
  .prospects.find(
    prospect => prospect.id === prospectId
  )!;

target.expectedBonusMillions = 1;

const secondResources =
  getInternationalScoutingResources(signingWorld, 2);

if (
  !secondResources.discoveredProspectIds.includes(
    prospectId
  )
) {
  secondResources.discoveredProspectIds.push(
    prospectId
  );
}

function pool(universe: GMUniverse, teamId = 1) {
  return getOrganizationInternationalBonusPool(
    universe,
    teamId
  );
}

function execute(
  universe: GMUniverse,
  date = "2027-01-17"
) {
  return executeInternationalSigning(
    { ...universe, currentDate: date },
    prospectId,
    seed
  );
}

const first = submitInternationalSigningOffer(
  signingWorld,
  1,
  prospectId,
  2
);

const competing = submitInternationalSigningOffer(
  first,
  2,
  prospectId,
  1
);

const competitionSnapshot =
  structuredClone(competing);

validateInternationalOfferCommitments(competing);
pass("Pending commitments reconcile before execution");

assert.equal(
  executeInternationalSigning(
    competing,
    prospectId,
    seed
  ),
  competing
);
pass("Waiting decision does not mutate universe");

const signed = execute(competing);

const state = signed.internationalFreeAgency!;
const signing = state.signings[0];

assert.equal(state.signings.length, 1);
pass("International signing successfully executed");

assert.equal(signing.teamId, 1);
assert.equal(signing.prospectId, prospectId);
assert.equal(signing.playerId, prospectId);
pass("Winning organization receives prospect");

assert.equal(signing.bonusMillions, 2);
assert.equal(signing.signingDate, "2027-01-17");
pass("Signing bonus and date recorded");

assert.equal(state.offers[0].status, "accepted");
assert.equal(state.offers[1].status, "rejected");
pass("Winning and unsuccessful offers resolved");

assert.ok(
  state.offers.every(
    offer => offer.decisionDate === "2027-01-17"
  )
);
pass("Offer decision dates recorded");

assert.equal(
  pool(signed, 1).committedBonusMillions,
  0
);
assert.equal(
  pool(signed, 1).spentBonusMillions,
  2
);
pass("Winning commitment converted into actual spending");

assert.equal(
  getInternationalBonusPoolRemaining(
    pool(signed, 1)
  ),
  4
);
pass("Winning organization retains correct remaining pool");

assert.equal(
  pool(signed, 2).committedBonusMillions,
  0
);
assert.equal(
  pool(signed, 2).spentBonusMillions,
  0
);
pass("Unsuccessful organization receives commitment refund");

assert.equal(
  getInternationalBonusPoolRemaining(
    pool(signed, 2)
  ),
  6
);
pass("Unsuccessful organization recovers full available pool");

const signedProspect = state.prospects.find(
  prospect => prospect.id === prospectId
)!;

assert.equal(signedProspect.status, "signed");
assert.equal(
  signedProspect.signingOrganizationId,
  1
);
pass("Prospect signing status and ownership updated");

const player = signed.players.find(
  entry => entry.id === prospectId
)!;

assert.ok(player);
assert.equal(player.name, target.name);
assert.equal(player.organizationId, 1);
pass("Professional player record created");

assert.equal(player.rosterStatus, "minor-league");
assert.equal(player.onFortyMan, false);
assert.equal(player.onActiveRoster, false);
pass("International signing enters minor league roster");

assert.equal(player.salaryMillions, null);
assert.equal(player.salaryType, "unknown");
pass("No fabricated major league salary assigned");

assert.equal(
  signed.teams.find(team => team.id === 1)!
    .playerIds.includes(player.id),
  true
);
pass("Player added to winning organization membership");

assert.equal(
  signed.teams.find(team => team.id === 2)!
    .playerIds.includes(player.id),
  false
);
pass("Unsuccessful organization receives no player");

assert.deepEqual(
  signed.teams.map(team => team.payrollMillions),
  initialized.teams.map(team => team.payrollMillions)
);
pass("International bonuses remain separate from MLB payroll");

assert.equal(signed.transactions.length, 1);
assert.equal(signed.transactions[0].type, "signing");
assert.deepEqual(
  signed.transactions[0].playerIds,
  [prospectId]
);
pass("International signing transaction recorded");

validateInternationalOfferCommitments(signed);
pass("Financial commitments reconcile after signing");

assert.throws(() => execute(signed));
pass("Duplicate professional signing rejected");

const weak = submitInternationalSigningOffer(
  signingWorld,
  1,
  prospectId,
  0.5
);

const rejected = execute(weak);

assert.equal(
  rejected.internationalFreeAgency!.offers[0].status,
  "rejected"
);
assert.equal(
  pool(rejected).committedBonusMillions,
  0
);
assert.equal(rejected.players.length, 0);
pass("Rejected offer releases funds without signing player");

const mixedFirst = submitInternationalSigningOffer(
  signingWorld,
  1,
  prospectId,
  0.8
);

const mixed = submitInternationalSigningOffer(
  mixedFirst,
  2,
  prospectId,
  0.5
);

const mixedResult = execute(mixed);

assert.equal(
  mixedResult.internationalFreeAgency!.offers[0].status,
  "pending"
);
assert.equal(
  mixedResult.internationalFreeAgency!.offers[1].status,
  "rejected"
);
assert.equal(
  pool(mixedResult, 1).committedBonusMillions,
  0.8
);
assert.equal(
  pool(mixedResult, 2).committedBonusMillions,
  0
);
pass("Partial rejection preserves negotiable offer commitments");

const exemptWorld = structuredClone(signingWorld);

exemptWorld.internationalFreeAgency!.prospects.find(
  prospect => prospect.id === prospectId
)!.expectedBonusMillions = 0.005;

const exempt = submitInternationalSigningOffer(
  exemptWorld,
  1,
  prospectId,
  0.01
);

const exemptSigned = execute(exempt);

assert.equal(
  exemptSigned.internationalFreeAgency!
    .signings[0].bonusMillions,
  0.01
);
assert.equal(
  pool(exemptSigned).spentBonusMillions,
  0
);
pass("Exempt signing records bonus without charging pool");

const corrupted = structuredClone(competing);

pool(corrupted, 1).committedBonusMillions = 0;

const corruptedSnapshot =
  structuredClone(corrupted);

assert.throws(() => execute(corrupted));

assert.deepEqual(corrupted, corruptedSnapshot);
pass("Missing commitment blocks signing atomically");

const excessive = structuredClone(competing);

pool(excessive, 1).committedBonusMillions = 3;

assert.throws(() => execute(excessive));
pass("Excessive untracked commitment rejected");

const unrelatedId =
  resources.discoveredProspectIds[1];

const unrelated = submitInternationalSigningOffer(
  competing,
  1,
  unrelatedId,
  0.5
);

const unrelatedResult = execute(unrelated);

assert.equal(
  pool(unrelatedResult, 1).committedBonusMillions,
  0.5
);
assert.equal(
  unrelatedResult.internationalFreeAgency!.offers.find(
    offer => offer.prospectId === unrelatedId
  )!.status,
  "pending"
);
pass("Unrelated prospect commitments remain intact");

assert.deepEqual(
  competing,
  competitionSnapshot
);
pass("Original competing offers preserved");

assert.deepEqual(initialized, snapshot);
pass("Original initialized universe preserved");

console.log();
console.log(
  "SIGNING EXECUTION CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL SIGNING EXECUTION: PASS");
