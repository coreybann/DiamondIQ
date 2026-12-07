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
  executeInternationalSigning,
} from "../../src/lib/play-gm/executeInternationalSigning";

import {
  calculateInternationalSigningAge,
} from "../../src/lib/play-gm/evaluateInternationalSigningEligibility";

import {
  refreshRuleFiveProfessionalService,
} from "../../src/lib/play-gm/trackRuleFiveProfessionalService";

const professionalWorld = structuredClone(initialized);

const target =
  professionalWorld.internationalFreeAgency!.prospects.find(
    prospect => prospect.id === prospectId
  )!;

target.expectedBonusMillions = 1;
target.overallPotential = 65;
target.currentAbility = 30;

const offered = submitInternationalSigningOffer(
  professionalWorld,
  1,
  prospectId,
  2
);

const offeredSnapshot = structuredClone(offered);

const signed = executeInternationalSigning(
  {
    ...offered,
    currentDate: "2027-01-17",
  },
  prospectId,
  seed
);

const player = signed.players.find(
  entry => entry.id === prospectId
)!;

assert.ok(player);
pass("International prospect becomes professional player");

assert.equal(
  player.prospectProjectionScore,
  target.overallPotential
);
pass("Generated prospect potential preserved");

assert.equal(
  player.prospectDevelopmentScore,
  target.currentAbility
);
pass("Generated current ability preserved");

assert.equal(player.organizationId, 1);
assert.equal(player.rosterStatus, "minor-league");
pass("Professional minor league ownership established");

assert.equal(player.onFortyMan, false);
assert.equal(player.onActiveRoster, false);
pass("International signing consumes no MLB roster spots");

assert.equal(player.minorLeagueContract, undefined);
pass("Amateur signing does not receive expiring minor league free-agent contract");

assert.equal(player.salaryMillions, null);
assert.equal(player.salaryType, "unknown");
pass("No unsupported professional salary fabricated");

assert.equal(
  player.contractStatus,
  "International amateur signing"
);
pass("Amateur signing contract classification preserved");

const service = signed.ruleFiveProfessionalService!.find(
  entry => entry.playerId === prospectId
)!;

assert.ok(service);
pass("Rule Five professional service record created");

assert.equal(
  service.firstProfessionalSigningDate,
  "2027-01-17"
);
pass("First professional signing date recorded");

assert.equal(
  service.ageAtFirstProfessionalSigning,
  calculateInternationalSigningAge(
    target.birthDate,
    "2027-01-17"
  )
);
pass("Age at first professional signing recorded");

assert.equal(
  service.completedProfessionalSeasons,
  0
);
pass("New signing begins with zero completed professional seasons");

assert.equal(service.source, "simulated");
pass("Professional service source classified correctly");

const refreshed =
  refreshRuleFiveProfessionalService({
    ...signed,
    currentDate: "2027-10-02",
  });

const refreshedService =
  refreshed.ruleFiveProfessionalService!.find(
    entry => entry.playerId === prospectId
  )!;

assert.equal(
  refreshedService.completedProfessionalSeasons,
  1
);
pass("International signing accrues completed professional season");

assert.equal(
  refreshedService.firstProfessionalSigningDate,
  service.firstProfessionalSigningDate
);
pass("Professional service refresh preserves original signing date");

const refreshedAgain =
  refreshRuleFiveProfessionalService(refreshed);

assert.equal(
  refreshedAgain.ruleFiveProfessionalService!.find(
    entry => entry.playerId === prospectId
  )!.completedProfessionalSeasons,
  1
);
pass("Repeated service refresh does not duplicate completed seasons");

assert.equal(
  signed.ruleFiveProfessionalService!.filter(
    entry => entry.playerId === prospectId
  ).length,
  1
);
pass("Exactly one professional service record created");

const invalidTalent = structuredClone(offered);

invalidTalent.internationalFreeAgency!.prospects.find(
  prospect => prospect.id === prospectId
)!.currentAbility = 75;

const invalidSnapshot = structuredClone(invalidTalent);

assert.throws(() =>
  executeInternationalSigning(
    {
      ...invalidTalent,
      currentDate: "2027-01-17",
    },
    prospectId,
    seed
  )
);

assert.deepEqual(invalidTalent, invalidSnapshot);
pass("Invalid prospect talent blocks signing atomically");

assert.deepEqual(
  signed.teams.map(team => team.payrollMillions),
  initialized.teams.map(team => team.payrollMillions)
);
pass("Professional service integration preserves MLB payroll");

assert.deepEqual(
  offered,
  offeredSnapshot
);
pass("Original pending signing universe preserved");

assert.deepEqual(initialized, snapshot);
pass("Original initialized universe preserved");

console.log();
console.log(
  "PROFESSIONAL SERVICE CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL PROFESSIONAL SERVICE: PASS");
