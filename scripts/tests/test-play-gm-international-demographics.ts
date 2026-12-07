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
  calculateInternationalSigningAge,
  evaluateInternationalProspectEligibility,
} from "../../src/lib/play-gm/evaluateInternationalSigningEligibility";

import {
  INTERNATIONAL_COUNTRY_WEIGHTS,
  selectInternationalCountry,
  generateInternationalBirthDate,
  generateInternationalProspectName,
} from "../../src/lib/play-gm/internationalProspectDemographics";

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

const generated =
  generateInternationalProspects(
    scheduled,
    "demographics-test",
    5000
  );

const prospects =
  generated.internationalFreeAgency!.prospects;

const countries = new Map<string, number>();
const ages = new Map<number, number>();

for (const prospect of prospects) {
  countries.set(
    prospect.country,
    (countries.get(prospect.country) ?? 0) + 1
  );

  const age = calculateInternationalSigningAge(
    prospect.birthDate,
    "2027-01-15"
  );

  assert.notEqual(age, null);

  ages.set(
    age!,
    (ages.get(age!) ?? 0) + 1
  );
}

assert.equal(countries.size, 15);
pass("All 15 modeled countries represented");

assert.equal(
  INTERNATIONAL_COUNTRY_WEIGHTS.reduce(
    (sum, entry) => sum + entry.weight,
    0
  ),
  100
);
pass("Country weights total 100 percent");

const dominicanShare =
  countries.get("Dominican Republic")! / prospects.length;

assert.ok(
  dominicanShare > 0.44 &&
  dominicanShare < 0.52
);
pass("Dominican Republic remains largest prospect source");

const venezuelanShare =
  countries.get("Venezuela")! / prospects.length;

assert.ok(
  venezuelanShare > 0.24 &&
  venezuelanShare < 0.32
);
pass("Venezuela remains second major prospect source");

assert.equal(ages.size, 5);
pass("Five signing age groups represented");

const youngestShare =
  ages.get(16)! / prospects.length;

assert.ok(
  youngestShare > 0.66 &&
  youngestShare < 0.74
);
pass("Most prospects enter at age 16");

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
pass("Every generated prospect remains signing eligible");

assert.ok(
  new Set(
    prospects.map(prospect => prospect.birthDate)
  ).size > 500
);
pass("Birth dates vary throughout eligible age groups");

assert.equal(
  selectInternationalCountry(() => 0),
  "Dominican Republic"
);
pass("Country selection lower boundary supported");

assert.equal(
  selectInternationalCountry(() => 0.999999),
  "Australia"
);
pass("Country selection upper boundary supported");

assert.equal(
  generateInternationalProspectName(
    "Japan",
    () => 0
  ),
  "Haruto Sato"
);
pass("Japanese name pool supported");

assert.equal(
  generateInternationalProspectName(
    "South Korea",
    () => 0
  ),
  "Min-jun Kim"
);
pass("South Korean name pool supported");

assert.equal(
  generateInternationalProspectName(
    "Brazil",
    () => 0
  ),
  "Joao Silva"
);
pass("Brazilian name pool supported");

assert.equal(
  generateInternationalProspectName(
    "Bahamas",
    () => 0
  ),
  "Joshua Johnson"
);
pass("Bahamian name pool supported");

assert.equal(
  generateInternationalBirthDate(2027, () => 0),
  "2010-01-16"
);
pass("Youngest age-group lower date boundary supported");

assert.throws(() =>
  generateInternationalBirthDate(2027.5, () => 0)
);
pass("Invalid signing year rejected");

const randomA =
  createSimulationRandom("demographics-repeat");

const randomB =
  createSimulationRandom("demographics-repeat");

assert.deepEqual(
  Array.from({ length: 100 }, () =>
    generateInternationalBirthDate(2027, randomA)
  ),
  Array.from({ length: 100 }, () =>
    generateInternationalBirthDate(2027, randomB)
  )
);
pass("Demographic generation remains deterministic");

assert.deepEqual(
  generateInternationalProspects(
    scheduled,
    "demographics-test",
    5000
  ).internationalFreeAgency!.prospects,
  prospects
);
pass("Complete prospect class remains reproducible");

assert.equal(
  scheduled.internationalFreeAgency!.prospects.length,
  0
);
pass("Original universe preserved");

console.log();
console.log("--- COUNTRY DISTRIBUTION ---");

for (const [country, count] of [...countries].sort(
  (a, b) => b[1] - a[1]
)) {
  console.log(
    country + ": " +
    (count / prospects.length * 100).toFixed(1) + "%"
  );
}

console.log();
console.log("--- AGE DISTRIBUTION ---");

for (const [age, count] of [...ages].sort(
  (a, b) => a[0] - b[0]
)) {
  console.log(
    "Age " + age + ": " +
    (count / prospects.length * 100).toFixed(1) + "%"
  );
}

console.log();
console.log(
  "DEMOGRAPHIC CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("INTERNATIONAL DEMOGRAPHICS: PASS");
