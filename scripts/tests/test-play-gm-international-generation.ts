import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  initializeInternationalSigningPeriod,
} from "../../src/lib/play-gm/internationalSigningCalendar";

import {
  generateInternationalProspects,
  DEFAULT_INTERNATIONAL_CLASS_SIZE,
} from "../../src/lib/play-gm/generateInternationalProspects";

import {
  evaluateInternationalProspectEligibility,
} from "../../src/lib/play-gm/evaluateInternationalSigningEligibility";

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

const scheduled =
  initializeInternationalSigningPeriod(world);

const snapshot = structuredClone(scheduled);

const generated =
  generateInternationalProspects(
    scheduled,
    "test-franchise"
  );

const prospects =
  generated.internationalFreeAgency!.prospects;

assert.equal(
  prospects.length,
  DEFAULT_INTERNATIONAL_CLASS_SIZE
);
pass("Default annual prospect class generated");

assert.equal(prospects.length, 1200);
pass("Default class contains 1200 prospects");

assert.equal(
  new Set(prospects.map(player => player.id)).size,
  prospects.length
);
pass("Every prospect receives a unique ID");

assert.ok(
  prospects.every(
    prospect => prospect.name.trim().length > 0
  )
);
pass("Every prospect receives a generated identity");

assert.ok(
  prospects.every(
    prospect => prospect.signingYear === 2027
  )
);
pass("Correct annual signing class assigned");

assert.ok(
  prospects.every(
    prospect => prospect.status === "available"
  )
);
pass("Generated prospects begin available");

assert.ok(
  prospects.every(
    prospect => prospect.signingOrganizationId === null
  )
);
pass("Generated prospects begin without organization ownership");

assert.ok(
  prospects.every(
    prospect =>
      evaluateInternationalProspectEligibility(
        prospect,
        2027,
        "2027-01-15"
      ).eligible
  )
);
pass("Every generated prospect meets signing eligibility");

const repeated =
  generateInternationalProspects(
    scheduled,
    "test-franchise"
  );

assert.deepEqual(
  repeated.internationalFreeAgency!.prospects,
  prospects
);
pass("Identical franchise seed reproduces identical class");

const different =
  generateInternationalProspects(
    scheduled,
    "different-franchise"
  );

assert.notDeepEqual(
  different.internationalFreeAgency!.prospects,
  prospects
);
pass("Different franchise seed generates different identities");

assert.equal(
  generateInternationalProspects(
    generated,
    "test-franchise"
  ),
  generated
);
pass("Existing class is preserved on repeated generation");

const custom =
  generateInternationalProspects(
    scheduled,
    "test-franchise",
    50
  );

assert.equal(
  custom.internationalFreeAgency!.prospects.length,
  50
);
pass("Custom class size supported");

const collisionWorld =
  structuredClone(scheduled);

collisionWorld.players.push({
  id: prospects[0].id,
} as GMPlayer);

const collisionResult =
  generateInternationalProspects(
    collisionWorld,
    "test-franchise",
    50
  );

assert.ok(
  collisionResult.internationalFreeAgency!.prospects.every(
    prospect => prospect.id !== prospects[0].id
  )
);
pass("Existing professional player ID collision prevented");

const historicalWorld =
  structuredClone(scheduled);

historicalWorld.internationalFreeAgencyHistory = {
  modelVersion: 1,
  completedPeriods: [{
    ...structuredClone(
      generated.internationalFreeAgency!
    ),
    signingYear: 2026,
    status: "completed",
    completedDate: "2026-12-16",
  }],
};

const historicalResult =
  generateInternationalProspects(
    historicalWorld,
    "test-franchise",
    50
  );

const historicalIds = new Set(
  prospects.map(prospect => prospect.id)
);

assert.ok(
  historicalResult.internationalFreeAgency!.prospects.every(
    prospect => !historicalIds.has(prospect.id)
  )
);
pass("Archived prospect IDs cannot be reused");

assert.throws(() =>
  generateInternationalProspects(
    scheduled,
    "test-franchise",
    0
  )
);
pass("Empty class size rejected");

assert.throws(() =>
  generateInternationalProspects(
    scheduled,
    "test-franchise",
    5001
  )
);
pass("Excessive class size rejected");

assert.throws(() =>
  generateInternationalProspects(
    scheduled,
    "test-franchise",
    10.5
  )
);
pass("Fractional class size rejected");

assert.throws(() =>
  generateInternationalProspects(
    scheduled,
    ""
  )
);
pass("Missing franchise seed rejected");

assert.throws(() =>
  generateInternationalProspects(
    world,
    "test-franchise"
  )
);
pass("Uninitialized signing period rejected");

const completed = structuredClone(scheduled);
completed.internationalFreeAgency!.status = "completed";

assert.throws(() =>
  generateInternationalProspects(
    completed,
    "test-franchise"
  )
);
pass("Completed signing period rejects generation");

const duplicate = structuredClone(generated);

duplicate.internationalFreeAgency!.prospects.push(
  prospects[0]
);

assert.throws(() =>
  generateInternationalProspects(
    duplicate,
    "test-franchise"
  )
);
pass("Duplicate existing prospect IDs rejected");

assert.deepEqual(scheduled, snapshot);
pass("Original universe preserved");

assert.deepEqual(generated.players, world.players);
pass("Unsigned prospects remain outside professional rosters");

assert.deepEqual(generated.teams, world.teams);
pass("Organization rosters and payrolls remain unchanged");

console.log();
console.log(
  "GENERATION CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL PROSPECT GENERATION: PASS");
