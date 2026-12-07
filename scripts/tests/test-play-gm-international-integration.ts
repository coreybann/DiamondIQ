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
  integrateFranchiseInternationalFreeAgency,
} from "../../src/lib/play-gm/integrateFranchiseInternationalFreeAgency";

import {
  submitInternationalSigningOffer,
} from "../../src/lib/play-gm/internationalSigningOffers";

import {
  validateInternationalOfferCommitments,
} from "../../src/lib/play-gm/executeInternationalSigning";

const integrationWorld = structuredClone(initialized);

delete integrationWorld.internationalFreeAgency;
delete integrationWorld.internationalFreeAgencyHistory;

integrationWorld.currentDate = "2026-12-20";

function advance(
  universe: GMUniverse,
  date: string
) {
  return integrateFranchiseInternationalFreeAgency(
    { ...universe, currentDate: date },
    1,
    seed
  );
}

const preseason = advance(
  integrationWorld,
  "2026-12-20"
).universe;

const scheduled =
  preseason.internationalFreeAgency!;

assert.equal(scheduled.signingYear, 2027);
assert.equal(scheduled.status, "scheduled");
pass("Upcoming international signing period initialized automatically");

assert.equal(scheduled.prospects.length, 1200);
pass("International prospect class generated automatically");

assert.equal(scheduled.bonusPools.length, 30);
pass("All organization bonus pools initialized");

assert.equal(scheduled.scoutingResources.length, 30);
pass("All organization scouting resources initialized");

const preserved = advance(
  preseason,
  "2026-12-21"
).universe;

assert.deepEqual(
  preserved.internationalFreeAgency!.prospects,
  scheduled.prospects
);
pass("Daily advancement preserves generated prospect class");

const opening = advance(
  preserved,
  "2027-01-15"
);

assert.equal(
  opening.universe.internationalFreeAgency!.status,
  "open"
);
pass("International signing period opens automatically");

assert.ok(opening.evaluationsCompleted > 0);
pass("Scheduled AI scouting integrated into calendar");

const offerRound = advance(
  opening.universe,
  "2027-01-16"
);

assert.ok(offerRound.offersSubmitted > 0);
pass("Scheduled AI signing offers integrated into calendar");

assert.ok(
  offerRound.universe.internationalFreeAgency!
    .offers.every(
      offer => offer.teamId !== 1
    )
);
pass("Automatic AI offers exclude human organization");

const resolution = advance(
  offerRound.universe,
  "2027-01-30"
);

assert.ok(resolution.aiSigningsCompleted > 0);
pass("Calendar processes international player decisions");

validateInternationalOfferCommitments(
  resolution.universe
);
pass("Calendar-driven signing finances reconcile");

const humanWorld = structuredClone(initialized);

humanWorld.internationalFreeAgency!.prospects.find(
  prospect => prospect.id === prospectId
)!.expectedBonusMillions = 1;

const humanOffer = submitInternationalSigningOffer(
  humanWorld,
  1,
  prospectId,
  2
);

const humanResult = advance(
  humanOffer,
  "2027-01-17"
);

assert.equal(
  humanResult.humanSigningsCompleted,
  1
);
pass("Calendar resolves human signing offers");

const saved = JSON.parse(
  JSON.stringify(humanResult.universe)
) as GMUniverse;

assert.deepEqual(
  saved.internationalFreeAgency,
  humanResult.universe.internationalFreeAgency
);
pass("International signing state survives serialization");

assert.deepEqual(
  saved.ruleFiveProfessionalService,
  humanResult.universe.ruleFiveProfessionalService
);
pass("Professional service survives serialization");

const resumed = advance(
  saved,
  "2027-01-18"
).universe;

assert.equal(
  resumed.internationalFreeAgency!.signings.length,
  1
);
pass("Reloaded franchise does not duplicate completed signing");

const deadline = advance(
  resumed,
  "2027-12-15"
).universe;

assert.equal(
  deadline.internationalFreeAgency!.status,
  "open"
);
pass("Final signing day remains available");

const nextPeriod = advance(
  deadline,
  "2027-12-16"
).universe;

assert.equal(
  nextPeriod.internationalFreeAgency!.signingYear,
  2028
);
assert.equal(
  nextPeriod.internationalFreeAgency!.status,
  "scheduled"
);
pass("Completed signing period transitions to next annual class");

const history =
  nextPeriod.internationalFreeAgencyHistory!
    .completedPeriods;

assert.equal(history.length, 1);
assert.equal(history[0].signingYear, 2027);
assert.equal(history[0].status, "completed");
pass("Completed international signing period archived");

assert.deepEqual(
  history[0].signings,
  deadline.internationalFreeAgency!.signings
);
pass("All historical international signing records preserved");

assert.equal(
  history[0].signings.filter(
    signing => signing.teamId === 1
  ).length,
  1
);
pass("Original human signing preserved in annual history");

assert.ok(
  history[0].signings.some(
    signing =>
      signing.playerId === prospectId &&
      signing.teamId === 1
  )
);
pass("Original human prospect ownership preserved in signing history");

assert.ok(
  history[0].signings.some(
    signing => signing.teamId !== 1
  )
);
pass("Final-day AI signings preserved in annual history");

assert.equal(
  new Set(
    history[0].signings.map(
      signing => signing.playerId
    )
  ).size,
  history[0].signings.length
);
pass("Archived international signings contain no duplicate players");

assert.ok(
  history[0].bonusPools.every(
    pool => pool.committedBonusMillions === 0
  )
);
pass("Completed signing period retains no pending commitments");

assert.ok(
  nextPeriod.internationalFreeAgency!.bonusPools.every(
    pool =>
      pool.spentBonusMillions === 0 &&
      pool.committedBonusMillions === 0
  )
);
pass("New annual bonus pools reset independently");

assert.ok(
  nextPeriod.internationalFreeAgency!
    .scoutingResources.every(
      resource => resource.usedPoints === 0
    )
);
pass("New annual scouting resources reset");

const oldIds = new Set(
  history[0].prospects.map(prospect => prospect.id)
);

assert.ok(
  nextPeriod.internationalFreeAgency!
    .prospects.every(
      prospect => !oldIds.has(prospect.id)
    )
);
pass("New international class receives distinct prospect IDs");

assert.ok(
  nextPeriod.players.some(
    player =>
      player.id === prospectId &&
      player.organizationId === 1
  )
);
pass("Previously signed players survive annual transition");

assert.deepEqual(
  nextPeriod.teams.map(team => team.payrollMillions),
  initialized.teams.map(team => team.payrollMillions)
);
pass("Annual international transition preserves MLB payroll");

assert.deepEqual(initialized, snapshot);
pass("Original initialized universe preserved");

console.log();
console.log(
  "INTEGRATION CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL CALENDAR INTEGRATION: PASS");
