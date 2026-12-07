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
  runAIInternationalScouting,
} from "../../src/lib/play-gm/runAIInternationalScouting";

import {
  runAIInternationalSignings,
} from "../../src/lib/play-gm/runAIInternationalSignings";

import {
  submitInternationalSigningOffer,
} from "../../src/lib/play-gm/internationalSigningOffers";

import {
  getOrganizationInternationalBonusPool,
  getInternationalBonusPoolRemaining,
} from "../../src/lib/play-gm/internationalBonusPools";

import {
  validateInternationalOfferCommitments,
} from "../../src/lib/play-gm/executeInternationalSigning";

const scouting = runAIInternationalScouting(
  initialized,
  1,
  seed
).universe;

const signingWorld = {
  ...scouting,
  currentDate: "2027-01-16",
};

const signingSnapshot =
  structuredClone(signingWorld);

const round = runAIInternationalSignings(
  signingWorld,
  1,
  seed
);

const offered = round.universe;

assert.ok(round.offersSubmitted > 0);
pass("AI organizations submit international signing offers");

assert.ok(
  round.organizationsSubmittingOffers > 0 &&
  round.organizationsSubmittingOffers <= 29
);
pass("AI organizations participate independently");

assert.ok(round.offersSubmitted <= 29 * 3);
pass("AI respects maximum offers per round");

assert.ok(
  offered.internationalFreeAgency!.offers.every(
    offer => offer.teamId !== 1
  )
);
pass("AI never submits offers for human organization");

assert.ok(
  offered.internationalFreeAgency!.offers.every(
    offer =>
      offered.internationalFreeAgency!
        .scoutingReports.some(
          report =>
            report.teamId === offer.teamId &&
            report.prospectId === offer.prospectId
        )
  )
);
pass("AI submits offers only for scouted prospects");

assert.ok(
  offered.internationalFreeAgency!.offers.every(
    offer => offer.status === "pending"
  )
);
pass("New AI offers receive player review period");

assert.equal(round.signingsCompleted, 0);
pass("AI cannot force immediate prospect acceptance");

validateInternationalOfferCommitments(offered);
pass("AI signing commitments reconcile");

assert.ok(
  offered.internationalFreeAgency!.bonusPools.every(
    pool =>
      getInternationalBonusPoolRemaining(pool) >= 0
  )
);
pass("AI organizations remain within bonus pool limits");

assert.equal(
  getOrganizationInternationalBonusPool(
    offered,
    1
  ).committedBonusMillions,
  0
);
pass("Human bonus pool remains untouched");

assert.deepEqual(
  runAIInternationalSignings(
    signingWorld,
    1,
    seed
  ),
  round
);
pass("AI signing strategy remains deterministic");

const repeated = runAIInternationalSignings(
  offered,
  1,
  seed
);

assert.equal(repeated.offersSubmitted, 0);
assert.equal(repeated.signingsCompleted, 0);
pass("Repeated same-day AI offers prevented");

const inactive = runAIInternationalSignings(
  {
    ...signingWorld,
    currentDate: "2027-01-17",
  },
  1,
  seed
);

assert.equal(inactive.offersSubmitted, 0);
pass("AI offer submission respects scheduled dates");

const resolved = runAIInternationalSignings(
  {
    ...offered,
    currentDate: "2027-01-30",
  },
  1,
  seed
);

assert.ok(resolved.aiSigningsCompleted > 0);
pass("AI offers produce completed professional signings");

assert.equal(
  resolved.signingsCompleted,
  resolved.aiSigningsCompleted
);
pass("AI signings classified correctly");

assert.ok(
  resolved.universe.internationalFreeAgency!
    .signings.every(
      signing =>
        resolved.universe.players.some(
          player =>
            player.id === signing.playerId &&
            player.organizationId === signing.teamId &&
            player.rosterStatus === "minor-league" &&
            !player.onFortyMan &&
            !player.onActiveRoster
        )
    )
);
pass("AI signings enter correct minor league organizations");

assert.ok(
  resolved.universe.internationalFreeAgency!
    .signings.every(
      signing =>
        resolved.universe.ruleFiveProfessionalService
          ?.some(
            service =>
              service.playerId === signing.playerId
          )
    )
);
pass("AI signings receive professional service records");

validateInternationalOfferCommitments(
  resolved.universe
);
pass("Financial commitments reconcile after AI signings");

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

const humanResult = runAIInternationalSignings(
  {
    ...humanOffer,
    currentDate: "2027-01-17",
  },
  1,
  seed
);

assert.equal(humanResult.humanSigningsCompleted, 1);
assert.equal(humanResult.aiSigningsCompleted, 0);
pass("Daily player decisions also resolve human offers");

assert.equal(
  humanResult.universe.players[0].organizationId,
  1
);
pass("Accepted human offer acquires prospect correctly");

const exhausted = structuredClone(signingWorld);

getOrganizationInternationalBonusPool(
  exhausted,
  2
).spentBonusMillions = 6;

const exhaustedResult =
  runAIInternationalSignings(
    exhausted,
    1,
    seed
  );

assert.ok(
  exhaustedResult.universe.internationalFreeAgency!
    .offers.filter(
      offer => offer.teamId === 2
    ).every(
      offer => offer.bonusMillions <= 0.01
    )
);
pass("Exhausted AI bonus pool permits only exempt offers");

const noReports = structuredClone(signingWorld);

noReports.internationalFreeAgency!.scoutingReports =
  noReports.internationalFreeAgency!.scoutingReports
    .filter(report => report.teamId !== 2);

const noReportResult =
  runAIInternationalSignings(
    noReports,
    1,
    seed
  );

assert.ok(
  noReportResult.universe.internationalFreeAgency!
    .offers.every(offer => offer.teamId !== 2)
);
pass("AI cannot bypass scouting requirements");

const closed = structuredClone(signingWorld);

closed.internationalFreeAgency!.status =
  "completed";

assert.equal(
  runAIInternationalSignings(
    closed,
    1,
    seed
  ).universe,
  closed
);
pass("Completed signing period prevents AI offers");

assert.throws(() =>
  runAIInternationalSignings(
    signingWorld,
    999,
    seed
  )
);
pass("Invalid human organization rejected");

assert.deepEqual(
  resolved.universe.teams.map(
    team => team.payrollMillions
  ),
  initialized.teams.map(
    team => team.payrollMillions
  )
);
pass("AI international signings preserve MLB payroll");

assert.deepEqual(signingWorld, signingSnapshot);
pass("Original universe preserved");

assert.deepEqual(initialized, snapshot);
pass("Original initialized universe preserved");

console.log();
console.log(
  "AI SIGNING CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("AI INTERNATIONAL SIGNINGS: PASS");
