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
  getRemainingInternationalScoutingPoints,
} from "../../src/lib/play-gm/internationalScoutingResources";

const aiSnapshot = structuredClone(initialized);

const round = runAIInternationalScouting(
  initialized,
  1,
  seed
);

const scouted = round.universe;

assert.equal(round.organizationsScouted, 29);
pass("All 29 AI organizations participate");

assert.equal(round.evaluationsCompleted, 29 * 8);
pass("AI organizations complete scheduled evaluations");

assert.equal(round.pointsSpent, 29 * 8);
pass("Initial AI evaluations consume correct resources");

assert.equal(
  getInternationalScoutingResources(
    scouted,
    1
  ).usedPoints,
  0
);
pass("Human scouting budget remains untouched");

assert.equal(
  scouted.internationalFreeAgency!
    .scoutingReports.filter(
      report => report.teamId === 1
    ).length,
  0
);
pass("AI never creates human scouting reports");

assert.ok(
  scouted.internationalFreeAgency!
    .scoutingReports.every(
      report =>
        getInternationalScoutingResources(
          scouted,
          report.teamId
        ).discoveredProspectIds.includes(
          report.prospectId
        )
    )
);
pass("AI evaluates only discovered prospects");

assert.ok(
  scouted.internationalFreeAgency!
    .scoutingReports.every(
      report => report.scoutingLevel === 1
    )
);
pass("Initial AI reports begin at first scouting level");

assert.deepEqual(
  runAIInternationalScouting(
    initialized,
    1,
    seed
  ),
  round
);
pass("AI scouting remains deterministic");

const repeated = runAIInternationalScouting(
  scouted,
  1,
  seed
);

assert.equal(repeated.evaluationsCompleted, 0);
assert.equal(repeated.pointsSpent, 0);
assert.equal(repeated.universe, scouted);
pass("Repeated same-day AI scouting prevented");

const inactive = {
  ...scouted,
  currentDate: "2027-01-16",
};

assert.equal(
  runAIInternationalScouting(
    inactive,
    1,
    seed
  ).universe,
  inactive
);
pass("AI scouting respects scheduled scouting days");

const nextRound = runAIInternationalScouting(
  {
    ...scouted,
    currentDate: "2027-01-22",
  },
  1,
  seed
);

assert.ok(nextRound.evaluationsCompleted > 0);
pass("AI scouting resumes on next scheduled date");

assert.ok(
  nextRound.universe.internationalFreeAgency!
    .scoutingReports.some(
      report => report.scoutingLevel > 1
    )
);
pass("AI develops advanced prospect evaluations");

assert.ok(
  nextRound.universe.internationalFreeAgency!
    .scoutingReports.every(
      report =>
        report.scoutingLevel >= 1 &&
        report.scoutingLevel <= 5
    )
);
pass("AI scouting respects maximum evaluation level");

const exhausted = structuredClone(initialized);

getInternationalScoutingResources(
  exhausted,
  2
).usedPoints = 600;

const exhaustedRound =
  runAIInternationalScouting(
    exhausted,
    1,
    seed
  );

assert.equal(
  exhaustedRound.organizationsScouted,
  28
);
pass("AI organization with exhausted budget skipped");

assert.equal(
  getRemainingInternationalScoutingPoints(
    exhaustedRound.universe,
    2
  ),
  0
);
pass("AI cannot overspend scouting resources");

const limited = structuredClone(initialized);

getInternationalScoutingResources(
  limited,
  2
).usedPoints = 599;

const limitedRound =
  runAIInternationalScouting(
    limited,
    1,
    seed
  );

assert.equal(
  limitedRound.universe.internationalFreeAgency!
    .scoutingReports.filter(
      report => report.teamId === 2
    ).length,
  1
);
pass("AI adapts evaluation volume to remaining points");

const discoveryWorld = structuredClone(initialized);

getInternationalScoutingResources(
  discoveryWorld,
  2
).discoveredProspectIds =
  getInternationalScoutingResources(
    discoveryWorld,
    2
  ).discoveredProspectIds.slice(0, 5);

const discoveryRound =
  runAIInternationalScouting(
    discoveryWorld,
    1,
    seed
  );

assert.equal(
  discoveryRound.prospectsDiscovered,
  10
);
pass("AI discovers additional prospects when needed");

assert.equal(
  getInternationalScoutingResources(
    discoveryRound.universe,
    2
  ).discoveredProspectIds.length,
  15
);
pass("AI discovery expands organization prospect coverage");

const closed = structuredClone(initialized);

closed.internationalFreeAgency!.status =
  "completed";

assert.equal(
  runAIInternationalScouting(
    closed,
    1,
    seed
  ).universe,
  closed
);
pass("Completed signing period prevents AI scouting");

assert.throws(() =>
  runAIInternationalScouting(
    initialized,
    999,
    seed
  )
);
pass("Invalid human organization rejected");

assert.deepEqual(
  scouted.internationalFreeAgency!.prospects,
  initialized.internationalFreeAgency!.prospects
);
pass("AI scouting preserves underlying prospect talent");

assert.deepEqual(
  scouted.internationalFreeAgency!.bonusPools,
  initialized.internationalFreeAgency!.bonusPools
);
pass("AI scouting does not consume signing bonus funds");

assert.deepEqual(
  scouted.teams,
  initialized.teams
);
pass("AI scouting preserves professional rosters and payroll");

assert.deepEqual(
  scouted.internationalFreeAgency!.offers,
  initialized.internationalFreeAgency!.offers
);
pass("Scouting does not prematurely submit signing offers");

assert.deepEqual(initialized, aiSnapshot);
pass("Original universe preserved");

console.log();
console.log(
  "AI SCOUTING CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("AI INTERNATIONAL SCOUTING: PASS");
