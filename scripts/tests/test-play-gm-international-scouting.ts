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
  generateInternationalScoutingReport,
  getInternationalScoutingReport,
  scoutInternationalProspect,
} from "../../src/lib/play-gm/internationalScoutingReports";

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

const generated = generateInternationalProspects(
  initializeInternationalSigningPeriod(world),
  "international-scouting-test",
  100
);

const snapshot = structuredClone(generated);

const prospect = {
  ...generated.internationalFreeAgency!.prospects[0],
  overallPotential: 60,
  currentAbility: 25,
};

const seed = "international-scouting-test";

function report(teamId: number, level: number) {
  return generateInternationalScoutingReport(
    prospect,
    teamId,
    generated.currentDate,
    level,
    seed
  );
}

const initial = report(1, 1);
const advanced = report(1, 5);

assert.equal(initial.confidence, 25);
pass("Initial scouting confidence established");

assert.equal(advanced.confidence, 90);
pass("Advanced scouting confidence established");

assert.deepEqual(report(1, 1), initial);
pass("Scouting estimates are reproducible");

assert.ok(
  Math.abs(
    initial.estimatedPotential -
    prospect.overallPotential
  ) <= 20
);
pass("Initial scouting error remains bounded");

assert.ok(
  Math.abs(
    advanced.estimatedPotential -
    prospect.overallPotential
  ) <= 5
);
pass("Advanced scouting error remains bounded");

assert.ok(
  Math.abs(
    advanced.estimatedPotential -
    prospect.overallPotential
  ) <= Math.abs(
    initial.estimatedPotential -
    prospect.overallPotential
  )
);
pass("Additional scouting improves or preserves potential accuracy");

const organizationReports = Array.from(
  { length: 30 },
  (_, index) => report(index + 1, 1)
);

assert.ok(
  new Set(
    organizationReports.map(
      entry => entry.estimatedPotential
    )
  ).size > 1
);
pass("Organizations receive independent scouting estimates");

assert.ok(
  organizationReports.every(
    entry =>
      entry.estimatedPotential >= 20 &&
      entry.estimatedPotential <= 80 &&
      entry.estimatedCurrentAbility >= 20 &&
      entry.estimatedCurrentAbility <=
        entry.estimatedPotential
  )
);
pass("Scouting grades remain internally consistent");

assert.throws(() => report(1, 0));
pass("Invalid scouting level rejected");

assert.throws(() => report(1, 6));
pass("Excessive scouting level rejected");

assert.throws(() => report(-1, 1));
pass("Invalid organization ID rejected");

assert.equal(
  getInternationalScoutingReport(
    generated,
    1,
    prospect.id
  ),
  null
);
pass("Unscouted prospect has no report");

const scouted = scoutInternationalProspect(
  generated,
  1,
  prospect.id,
  seed
);

assert.equal(
  getInternationalScoutingReport(
    scouted,
    1,
    prospect.id
  )!.scoutingLevel,
  1
);
pass("Initial scouting report persisted");

assert.equal(
  getInternationalScoutingReport(
    scouted,
    2,
    prospect.id
  ),
  null
);
pass("Scouting reports remain organization-specific");

assert.throws(() =>
  scoutInternationalProspect(
    scouted,
    1,
    prospect.id,
    seed
  )
);
pass("Repeated same-day scouting rejected");

const nextDay = {
  ...scouted,
  currentDate: "2026-12-21",
};

const improved = scoutInternationalProspect(
  nextDay,
  1,
  prospect.id,
  seed
);

assert.equal(
  getInternationalScoutingReport(
    improved,
    1,
    prospect.id
  )!.scoutingLevel,
  2
);
pass("Additional scouting increases report level");

assert.equal(
  improved.internationalFreeAgency!.scoutingReports.length,
  1
);
pass("Updated report replaces previous evaluation");

const secondTeam = scoutInternationalProspect(
  improved,
  2,
  prospect.id,
  seed
);

assert.equal(
  secondTeam.internationalFreeAgency!.scoutingReports.length,
  2
);
pass("Multiple organizations may scout the same prospect");

let fullyScouted = improved;

for (let day = 22; day <= 24; day++) {
  fullyScouted = scoutInternationalProspect(
    {
      ...fullyScouted,
      currentDate: "2026-12-" + day,
    },
    1,
    prospect.id,
    seed
  );
}

assert.equal(
  getInternationalScoutingReport(
    fullyScouted,
    1,
    prospect.id
  )!.scoutingLevel,
  5
);
pass("Maximum scouting level reached");

assert.equal(
  scoutInternationalProspect(
    fullyScouted,
    1,
    prospect.id,
    seed
  ),
  fullyScouted
);
pass("Maximum-level report remains unchanged");

assert.throws(() =>
  scoutInternationalProspect(
    generated,
    999,
    prospect.id,
    seed
  )
);
pass("Unknown scouting organization rejected");

assert.throws(() =>
  scoutInternationalProspect(
    generated,
    1,
    -1,
    seed
  )
);
pass("Unknown prospect rejected");

const unavailable = structuredClone(generated);

unavailable.internationalFreeAgency!
  .prospects[0].status = "signed";

assert.throws(() =>
  scoutInternationalProspect(
    unavailable,
    1,
    prospect.id,
    seed
  )
);
pass("Signed prospect cannot be scouted");

const closed = structuredClone(generated);
closed.internationalFreeAgency!.status = "completed";

assert.throws(() =>
  scoutInternationalProspect(
    closed,
    1,
    prospect.id,
    seed
  )
);
pass("Completed signing period rejects scouting");

assert.throws(() =>
  scoutInternationalProspect(
    {
      ...generated,
      currentDate: "2027-12-16",
    },
    1,
    prospect.id,
    seed
  )
);
pass("Scouting after signing deadline rejected");

assert.deepEqual(
  fullyScouted.internationalFreeAgency!.prospects,
  generated.internationalFreeAgency!.prospects
);
pass("Scouting never changes underlying prospect talent");

assert.deepEqual(generated, snapshot);
pass("Original universe preserved");

console.log();
console.log(
  "SCOUTING CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL SCOUTING REPORTS: PASS");
