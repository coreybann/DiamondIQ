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
  INTERNATIONAL_BONUS_BASELINES,
  generateInternationalSigningBonusDemand,
  getInternationalBonusNegotiationRange,
} from "../../src/lib/play-gm/internationalSigningBonusDemands";

import {
  getInternationalBonusPoolCharge,
} from "../../src/lib/play-gm/internationalBonusPools";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

function demand(
  potential: number,
  ability = 20,
  age = 16,
  draw = 0.5
) {
  return generateInternationalSigningBonusDemand(
    potential,
    ability,
    age,
    () => draw
  );
}

assert.equal(
  INTERNATIONAL_BONUS_BASELINES.length,
  13
);
pass("All thirteen potential grades have bonus baselines");

assert.equal(demand(20), 0.005);
pass("Low-ceiling prospects receive small bonus demands");

assert.equal(demand(50), 0.5);
pass("Grade 50 prospect receives appropriate baseline");

assert.equal(demand(80), 5.5);
pass("Elite prospect receives multimillion-dollar demand");

for (
  let grade = 25;
  grade <= 80;
  grade += 5
) {
  assert.ok(
    demand(grade) > demand(grade - 5)
  );
}
pass("Bonus demands increase with potential");

assert.ok(
  demand(60, 35) > demand(60, 25)
);
pass("Greater current ability increases bonus demand");

assert.ok(
  demand(60, 25, 19) <
  demand(60, 25, 16)
);
pass("Age adjustment influences bonus demand");

assert.ok(
  demand(60, 25, 16, 0.9) >
  demand(60, 25, 16, 0.1)
);
pass("Individual market variation supported");

assert.equal(
  demand(60, 25, 16, 0.5),
  demand(60, 25, 16, 0.5)
);
pass("Identical inputs produce identical demands");

assert.ok(
  demand(80, 50, 16, 0.999999) <= 6
);
pass("Maximum generated bonus demand enforced");

assert.ok(
  demand(20, 20, 20, 0) >= 0.001
);
pass("Minimum generated bonus demand enforced");

assert.throws(() => demand(85));
pass("Invalid potential grade rejected");

assert.throws(() => demand(40, 45));
pass("Current ability above potential rejected");

assert.throws(() => demand(40, 22));
pass("Invalid current ability grade rejected");

assert.throws(() => demand(40, 20, 15));
pass("Underage prospect rejected");

assert.throws(() =>
  demand(40, 20, 16, 1)
);
pass("Invalid market random draw rejected");

assert.equal(
  getInternationalBonusPoolCharge(demand(20)),
  0
);
pass("Low-value bonus exemption remains compatible");

assert.equal(
  getInternationalBonusPoolCharge(demand(50)),
  0.5
);
pass("Nonexempt bonuses charged correctly");

const range =
  getInternationalBonusNegotiationRange(2);

assert.equal(range.minimumBonusMillions, 1.5);
assert.equal(range.targetBonusMillions, 2);
assert.equal(range.premiumBonusMillions, 2.4);
pass("Negotiation range calculated");

assert.throws(() =>
  getInternationalBonusNegotiationRange(-1)
);
pass("Invalid negotiation demand rejected");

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
    "international-bonus-test",
    1200
  );

const prospects =
  generated.internationalFreeAgency!.prospects;

assert.ok(
  prospects.every(
    prospect =>
      Number.isFinite(prospect.expectedBonusMillions) &&
      prospect.expectedBonusMillions >= 0.001 &&
      prospect.expectedBonusMillions <= 6
  )
);
pass("All generated bonus demands remain valid");

assert.ok(
  new Set(
    prospects.map(
      prospect => prospect.expectedBonusMillions
    )
  ).size > 50
);
pass("Generated prospects have varied bonus demands");

const premium = prospects.filter(
  prospect => prospect.overallPotential >= 60
);

assert.ok(premium.length > 0);

assert.ok(
  premium.every(
    prospect => prospect.expectedBonusMillions >= 0.5
  )
);
pass("Premium prospects command substantial bonuses");

assert.ok(
  prospects.some(
    prospect => prospect.expectedBonusMillions <= 0.01
  )
);
pass("Exempt-bonus prospects exist in generated class");

assert.deepEqual(
  generateInternationalProspects(
    scheduled,
    "international-bonus-test",
    1200
  ).internationalFreeAgency!.prospects,
  prospects
);
pass("Complete bonus demand generation remains deterministic");

assert.equal(
  generateInternationalProspects(
    generated,
    "international-bonus-test"
  ),
  generated
);
pass("Existing prospect demands remain persistent");

assert.deepEqual(scheduled, snapshot);
pass("Original universe preserved");

const groups = [
  { label: "$10K or less", min: 0, max: 0.01 },
  { label: "$10K-$100K", min: 0.01, max: 0.1 },
  { label: "$100K-$500K", min: 0.1, max: 0.5 },
  { label: "$500K-$1M", min: 0.5, max: 1 },
  { label: "$1M-$3M", min: 1, max: 3 },
  { label: "$3M-$6M", min: 3, max: 6 },
];

console.log();
console.log("--- GENERATED BONUS DEMANDS ---");

for (const group of groups) {
  const count = prospects.filter(
    prospect =>
      prospect.expectedBonusMillions > group.min &&
      prospect.expectedBonusMillions <= group.max
  ).length;

  console.log(group.label + ": " + count);
}

const total = prospects.reduce(
  (sum, prospect) =>
    sum + prospect.expectedBonusMillions,
  0
);

console.log();
console.log(
  "Average demand: $" +
  Math.round(total / prospects.length * 1000000)
    .toLocaleString("en-US")
);

console.log(
  "Highest demand: $" +
  Math.max(
    ...prospects.map(
      prospect => prospect.expectedBonusMillions
    )
  ).toFixed(3) + "M"
);

console.log();
console.log(
  "BONUS DEMAND CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL BONUS DEMANDS: PASS");
