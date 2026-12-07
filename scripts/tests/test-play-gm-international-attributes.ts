import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  createSimulationRandom,
} from "../../src/lib/play-gm/simulationRandom";

import {
  initializeInternationalSigningPeriod,
} from "../../src/lib/play-gm/internationalSigningCalendar";

import {
  generateInternationalProspects,
} from "../../src/lib/play-gm/generateInternationalProspects";

import {
  INTERNATIONAL_POTENTIAL_DISTRIBUTION,
  generateInternationalPotential,
  generateInternationalProspectAttributes,
} from "../../src/lib/play-gm/internationalProspectAttributes";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const weightTotal =
  INTERNATIONAL_POTENTIAL_DISTRIBUTION.reduce(
    (sum, entry) => sum + entry.weight,
    0
  );

assert.ok(Math.abs(weightTotal - 100) < 0.000001);
pass("Potential distribution totals 100 percent");

assert.equal(
  generateInternationalPotential(() => 0),
  20
);
pass("Minimum potential grade supported");

assert.equal(
  generateInternationalPotential(() => 0.999999),
  80
);
pass("Maximum potential grade supported");

assert.throws(() =>
  generateInternationalProspectAttributes(
    15,
    () => 0.5
  )
);
pass("Underage prospect attributes rejected");

assert.throws(() =>
  generateInternationalProspectAttributes(
    16.5,
    () => 0.5
  )
);
pass("Invalid fractional age rejected");

const low =
  generateInternationalProspectAttributes(
    16,
    () => 0
  );

assert.equal(low.overallPotential, 20);
assert.equal(low.currentAbility, 20);
pass("Current ability cannot exceed potential");

const elite =
  generateInternationalProspectAttributes(
    16,
    () => 0.999999
  );

assert.equal(elite.overallPotential, 80);
assert.ok(elite.currentAbility < elite.overallPotential);
pass("Elite prospects still require development");

const younger =
  generateInternationalProspectAttributes(
    16,
    () => 0.95
  );

const older =
  generateInternationalProspectAttributes(
    20,
    () => 0.95
  );

assert.ok(
  older.currentAbility > younger.currentAbility
);
pass("Older prospects receive greater current readiness");

const random =
  createSimulationRandom("international-attributes-test");

const sample = Array.from(
  { length: 20000 },
  (_, index) =>
    generateInternationalProspectAttributes(
      16 + index % 5,
      random
    )
);

assert.ok(
  sample.every(
    player =>
      player.overallPotential >= 20 &&
      player.overallPotential <= 80
  )
);
pass("All potential grades remain within scouting scale");

assert.ok(
  sample.every(
    player =>
      player.currentAbility >= 20 &&
      player.currentAbility <= 50
  )
);
pass("All current ability grades remain within developmental range");

assert.ok(
  sample.every(
    player =>
      player.currentAbility <= player.overallPotential
  )
);
pass("Current ability never exceeds potential");

assert.ok(
  sample.every(
    player =>
      player.currentAbility % 5 === 0 &&
      player.overallPotential % 5 === 0
  )
);
pass("Grades use standard five-point scouting increments");

const eliteShare =
  sample.filter(
    player => player.overallPotential >= 70
  ).length / sample.length;

assert.ok(eliteShare > 0 && eliteShare < 0.01);
pass("Elite prospects remain rare");

const premiumShare =
  sample.filter(
    player => player.overallPotential >= 60
  ).length / sample.length;

assert.ok(
  premiumShare > 0.02 &&
  premiumShare < 0.04
);
pass("Premium prospects represent a limited share");

const developmentalShare =
  sample.filter(
    player => player.overallPotential <= 45
  ).length / sample.length;

assert.ok(
  developmentalShare > 0.80 &&
  developmentalShare < 0.90
);
pass("Most prospects have developmental ceilings");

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
    "international-talent-test"
  );

const prospects =
  generated.internationalFreeAgency!.prospects;

assert.ok(
  new Set(
    prospects.map(player => player.overallPotential)
  ).size >= 8
);
pass("Generated signing class contains varied potential grades");

assert.ok(
  new Set(
    prospects.map(player => player.currentAbility)
  ).size >= 3
);
pass("Generated signing class contains varied current ability");

assert.ok(
  prospects.every(
    player =>
      player.currentAbility <= player.overallPotential
  )
);
pass("Generated prospect attributes remain internally consistent");

assert.deepEqual(
  generateInternationalProspects(
    scheduled,
    "international-talent-test"
  ).internationalFreeAgency!.prospects,
  prospects
);
pass("Prospect attributes remain deterministic");

assert.equal(
  generateInternationalProspects(
    generated,
    "international-talent-test"
  ),
  generated
);
pass("Existing prospect attributes remain persistent");

assert.deepEqual(scheduled, snapshot);
pass("Original universe preserved");

const grades = new Map<number, number>();

for (const prospect of prospects) {
  grades.set(
    prospect.overallPotential,
    (grades.get(prospect.overallPotential) ?? 0) + 1
  );
}

console.log();
console.log("--- GENERATED CLASS POTENTIAL ---");

for (const [grade, count] of [...grades].sort(
  (a, b) => b[0] - a[0]
)) {
  console.log(
    "Grade " + grade + ": " +
    count + " prospects"
  );
}

console.log();
console.log(
  "ATTRIBUTE CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL PROSPECT ATTRIBUTES: PASS");
