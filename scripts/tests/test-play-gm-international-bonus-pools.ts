import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  initializeInternationalSigningPeriod,
} from "../../src/lib/play-gm/internationalSigningCalendar";

import {
  initializeInternationalBonusPools,
  validateInternationalBonusPool,
  getOrganizationInternationalBonusPool,
  getInternationalBonusPoolRemaining,
  getInternationalBonusPoolCharge,
  canAffordInternationalSigningBonus,
} from "../../src/lib/play-gm/internationalBonusPools";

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

const scheduled =
  initializeInternationalSigningPeriod(world);

const snapshot = structuredClone(scheduled);

const initialized =
  initializeInternationalBonusPools(scheduled);

assert.equal(
  initialized.internationalFreeAgency!.bonusPools.length,
  30
);
pass("All 30 organizations receive bonus pools");

const pool =
  getOrganizationInternationalBonusPool(initialized, 1);

assert.equal(pool.initialPoolMillions, 6);
pass("Default simulated allocation established");

assert.equal(pool.source, "simulated");
pass("Simulated allocations explicitly identified");

assert.equal(
  getInternationalBonusPoolRemaining(pool),
  6
);
pass("Initial spending capacity calculated");

assert.equal(
  initializeInternationalBonusPools(initialized),
  initialized
);
pass("Repeated initialization preserves existing pools");

const allocations = world.teams.map(
  (team, index) => ({
    teamId: team.id,
    poolMillions: 5 + index * 0.1,
  })
);

const official =
  initializeInternationalBonusPools(
    scheduled,
    allocations
  );

assert.equal(
  getOrganizationInternationalBonusPool(
    official,
    11
  ).initialPoolMillions,
  6
);
pass("Custom organization allocations supported");

assert.equal(
  getOrganizationInternationalBonusPool(
    official,
    1
  ).source,
  "official"
);
pass("Provided official allocation source retained");

assert.throws(() =>
  initializeInternationalBonusPools(
    scheduled,
    allocations.slice(1)
  )
);
pass("Incomplete allocations rejected");

assert.throws(() =>
  initializeInternationalBonusPools(
    scheduled,
    [
      ...allocations.slice(1),
      allocations[1],
    ]
  )
);
pass("Duplicate organization allocations rejected");

assert.throws(() =>
  initializeInternationalBonusPools(
    scheduled,
    [
      ...allocations.slice(1),
      { teamId: 999, poolMillions: 6 },
    ]
  )
);
pass("Unknown organization allocation rejected");

assert.throws(() =>
  initializeInternationalBonusPools(
    scheduled,
    [
      ...allocations.slice(1),
      { teamId: 1, poolMillions: -1 },
    ]
  )
);
pass("Negative allocation rejected");

assert.throws(() =>
  initializeInternationalBonusPools({
    ...scheduled,
    teams: scheduled.teams.slice(1),
  })
);
pass("Incomplete league rejected");

assert.throws(() =>
  initializeInternationalBonusPools(world)
);
pass("Uninitialized signing period rejected");

const adjusted = {
  ...pool,
  acquiredPoolMillions: 1,
  transferredPoolMillions: 0.5,
  committedBonusMillions: 1.5,
  spentBonusMillions: 2,
};

assert.equal(
  getInternationalBonusPoolRemaining(adjusted),
  3
);
pass("Acquired and transferred funds accounted for");

assert.equal(
  getInternationalBonusPoolRemaining({
    ...pool,
    committedBonusMillions: 2,
    spentBonusMillions: 4,
  }),
  0
);
pass("Fully allocated pool supported");

assert.throws(() =>
  validateInternationalBonusPool({
    ...pool,
    spentBonusMillions: 7,
  })
);
pass("Overspending rejected");

assert.throws(() =>
  validateInternationalBonusPool({
    ...pool,
    committedBonusMillions: -1,
  })
);
pass("Negative commitments rejected");

assert.throws(() =>
  validateInternationalBonusPool({
    ...pool,
    acquiredPoolMillions: Infinity,
  })
);
pass("Nonfinite financial values rejected");

assert.equal(
  getInternationalBonusPoolCharge(0.01),
  0
);
pass("Ten-thousand-dollar bonus exemption supported");

assert.equal(
  getInternationalBonusPoolCharge(0.010001),
  0.010001
);
pass("Bonus above exemption charged in full");

assert.throws(() =>
  getInternationalBonusPoolCharge(-0.5)
);
pass("Invalid signing bonus rejected");

assert.equal(
  canAffordInternationalSigningBonus(
    initialized,
    1,
    6
  ),
  true
);
pass("Exact remaining budget can be committed");

assert.equal(
  canAffordInternationalSigningBonus(
    initialized,
    1,
    6.01
  ),
  false
);
pass("Unaffordable signing bonus rejected");

const exhausted = structuredClone(initialized);

exhausted.internationalFreeAgency!
  .bonusPools[0].spentBonusMillions = 6;

assert.equal(
  canAffordInternationalSigningBonus(
    exhausted,
    1,
    0.01
  ),
  true
);
pass("Exempt signing permitted with exhausted pool");

assert.equal(
  canAffordInternationalSigningBonus(
    exhausted,
    1,
    0.02
  ),
  false
);
pass("Nonexempt signing blocked with exhausted pool");

assert.throws(() =>
  getOrganizationInternationalBonusPool(
    initialized,
    999
  )
);
pass("Unknown organization lookup rejected");

assert.deepEqual(scheduled, snapshot);
pass("Original universe preserved");

assert.deepEqual(
  initialized.teams,
  world.teams
);
pass("Major league payroll remains unchanged");

console.log();
console.log(
  "BONUS POOL CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL BONUS POOLS: PASS");
