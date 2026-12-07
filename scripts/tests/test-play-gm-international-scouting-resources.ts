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
  getInternationalScoutingReport,
} from "../../src/lib/play-gm/internationalScoutingReports";

import {
  initializeInternationalScoutingResources,
  getInternationalScoutingResources,
  getRemainingInternationalScoutingPoints,
  discoverInternationalProspects,
  spendInternationalScoutingPoints,
} from "../../src/lib/play-gm/internationalScoutingResources";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const seed = "international-resources-test";

const world: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-20",
  currentDate: "2026-12-20",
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

const snapshot = structuredClone(generated);

const initialized =
  initializeInternationalScoutingResources(
    generated,
    seed
  );

assert.equal(
  initialized.internationalFreeAgency!
    .scoutingResources.length,
  30
);
pass("All 30 organizations receive scouting resources");

const resources =
  getInternationalScoutingResources(initialized, 1);

assert.equal(resources.totalPoints, 600);
pass("Annual scouting budget established");

assert.equal(resources.usedPoints, 0);
pass("Initial scouting budget remains unspent");

assert.equal(resources.discoveredProspectIds.length, 100);
pass("Initial prospect discovery established");

assert.notDeepEqual(
  resources.discoveredProspectIds,
  getInternationalScoutingResources(
    initialized,
    2
  ).discoveredProspectIds
);
pass("Organizations discover different prospects");

assert.deepEqual(
  initializeInternationalScoutingResources(
    generated,
    seed
  ),
  initialized
);
pass("Initial discovery remains deterministic");

assert.equal(
  initializeInternationalScoutingResources(
    initialized,
    seed
  ),
  initialized
);
pass("Existing resources preserved");

const discovered = discoverInternationalProspects(
  initialized,
  1,
  seed
);

const afterDiscovery =
  getInternationalScoutingResources(discovered, 1);

assert.equal(
  afterDiscovery.discoveredProspectIds.length,
  110
);
pass("Discovery reveals ten additional prospects");

assert.equal(afterDiscovery.usedPoints, 5);
pass("Discovery consumes scouting points");

assert.equal(
  new Set(afterDiscovery.discoveredProspectIds).size,
  110
);
pass("Discovery does not duplicate prospects");

const regional = discoverInternationalProspects(
  initialized,
  1,
  seed,
  "Venezuela"
);

const regionalIds =
  getInternationalScoutingResources(
    regional,
    1
  ).discoveredProspectIds.slice(100);

assert.equal(regionalIds.length, 10);

assert.ok(
  regionalIds.every(id =>
    regional.internationalFreeAgency!.prospects.some(
      prospect =>
        prospect.id === id &&
        prospect.country === "Venezuela"
    )
  )
);
pass("Country-specific discovery supported");

assert.equal(
  discoverInternationalProspects(
    initialized,
    1,
    seed,
    "Unknown Country"
  ),
  initialized
);
pass("Empty discovery consumes no resources");

const prospectId = resources.discoveredProspectIds[0];

const scouted = spendInternationalScoutingPoints(
  initialized,
  1,
  prospectId,
  seed
);

assert.equal(
  getInternationalScoutingReport(
    scouted,
    1,
    prospectId
  )!.scoutingLevel,
  1
);
pass("Discovered prospect receives scouting report");

assert.equal(
  getRemainingInternationalScoutingPoints(scouted, 1),
  599
);
pass("Initial evaluation consumes one point");

assert.throws(() =>
  spendInternationalScoutingPoints(
    scouted,
    1,
    prospectId,
    seed
  )
);
pass("Repeated same-day evaluation rejected");

const improved = spendInternationalScoutingPoints(
  {
    ...scouted,
    currentDate: "2026-12-21",
  },
  1,
  prospectId,
  seed
);

assert.equal(
  getRemainingInternationalScoutingPoints(improved, 1),
  597
);
pass("Advanced evaluation consumes additional points");

let fullyScouted = improved;

for (let day = 22; day <= 24; day++) {
  fullyScouted = spendInternationalScoutingPoints(
    {
      ...fullyScouted,
      currentDate: "2026-12-" + day,
    },
    1,
    prospectId,
    seed
  );
}

assert.equal(
  getRemainingInternationalScoutingPoints(
    fullyScouted,
    1
  ),
  585
);
pass("Complete five-level evaluation costs fifteen points");

assert.equal(
  spendInternationalScoutingPoints(
    fullyScouted,
    1,
    prospectId,
    seed
  ),
  fullyScouted
);
pass("Maximum-level scouting consumes no extra points");

const hidden =
  initialized.internationalFreeAgency!.prospects.find(
    prospect =>
      !resources.discoveredProspectIds.includes(
        prospect.id
      )
  )!;

assert.throws(() =>
  spendInternationalScoutingPoints(
    initialized,
    1,
    hidden.id,
    seed
  )
);
pass("Undiscovered prospect cannot be evaluated");

const exhausted = structuredClone(initialized);

getInternationalScoutingResources(
  exhausted,
  1
).usedPoints = 600;

assert.throws(() =>
  discoverInternationalProspects(
    exhausted,
    1,
    seed
  )
);
pass("Discovery blocked when scouting budget exhausted");

assert.throws(() =>
  spendInternationalScoutingPoints(
    exhausted,
    1,
    prospectId,
    seed
  )
);
pass("Evaluation blocked when scouting budget exhausted");

assert.equal(
  getRemainingInternationalScoutingPoints(
    exhausted,
    2
  ),
  600
);
pass("Organization scouting budgets remain independent");

assert.throws(() =>
  getInternationalScoutingResources(
    initialized,
    999
  )
);
pass("Unknown organization rejected");

const closed = structuredClone(initialized);
closed.internationalFreeAgency!.status = "completed";

assert.throws(() =>
  discoverInternationalProspects(
    closed,
    1,
    seed
  )
);
pass("Completed signing period rejects discovery");

assert.throws(() =>
  spendInternationalScoutingPoints(
    closed,
    1,
    prospectId,
    seed
  )
);
pass("Completed signing period rejects evaluation");

assert.deepEqual(
  fullyScouted.internationalFreeAgency!.prospects,
  generated.internationalFreeAgency!.prospects
);
pass("Scouting resources never alter underlying talent");

assert.deepEqual(generated, snapshot);
pass("Original universe preserved");

assert.deepEqual(fullyScouted.teams, world.teams);
pass("Scouting points remain separate from MLB payroll");

console.log();
console.log(
  "RESOURCE CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL SCOUTING RESOURCES: PASS");
