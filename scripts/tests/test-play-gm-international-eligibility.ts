import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMInternationalProspect,
} from "../../src/lib/play-gm/internationalFreeAgencyTypes";

import {
  calculateInternationalSigningAge,
  evaluateInternationalProspectEligibility,
  evaluateInternationalSigningEligibility,
} from "../../src/lib/play-gm/evaluateInternationalSigningEligibility";

let passed = 0;

function check(name: string, condition: boolean) {
  assert.equal(condition, true, name);
  passed++;
  console.log(name + ": PASS");
}

const prospect: GMInternationalProspect = {
  id: 9000001,
  name: "Test Prospect",
  country: "Dominican Republic",
  birthDate: "2010-06-15",
  position: "SS",
  bats: "R",
  throws: "R",
  signingYear: 2027,
  overallPotential: 65,
  currentAbility: 25,
  expectedBonusMillions: 1.5,
  status: "available",
  signingOrganizationId: null,
};

function eligible(
  changes: Partial<GMInternationalProspect> = {},
  date = "2027-01-15"
) {
  return evaluateInternationalProspectEligibility(
    { ...prospect, ...changes },
    2027,
    date
  ).eligible;
}

check("Eligible 16-year-old prospect", eligible());

check(
  "Eligible 17-year-old prospect",
  eligible({ birthDate: "2009-06-15" })
);

check(
  "Underage prospect rejected",
  !eligible({ birthDate: "2011-01-16" })
);

check(
  "September 1 birthday cutoff accepted",
  eligible({ birthDate: "2010-09-01" })
);

check(
  "September 2 birthday cutoff rejected",
  !eligible({ birthDate: "2010-09-02" })
);

check(
  "Exact signing birthday calculated",
  calculateInternationalSigningAge(
    "2010-01-15",
    "2027-01-15"
  ) === 17
);

check(
  "Birthday not yet reached",
  calculateInternationalSigningAge(
    "2010-01-16",
    "2027-01-15"
  ) === 16
);

check(
  "Invalid birth date rejected",
  !eligible({ birthDate: "2010-02-30" })
);

check(
  "Future birth date rejected",
  !eligible({ birthDate: "2028-01-01" })
);

check(
  "Incorrect signing year rejected",
  !eligible({ signingYear: 2028 })
);

check(
  "Incorrect signing date year rejected",
  !eligible({}, "2028-01-15")
);

check(
  "Signed prospect rejected",
  !eligible({ status: "signed" })
);

check(
  "Unavailable prospect rejected",
  !eligible({ status: "unsigned" })
);

check(
  "Existing organization rejected",
  !eligible({ signingOrganizationId: 147 })
);

check(
  "Invalid prospect ID rejected",
  !eligible({ id: -1 })
);

check(
  "Missing prospect name rejected",
  !eligible({ name: "" })
);

check(
  "Missing country rejected",
  !eligible({ country: "" })
);

const world = {
  schemaVersion: 1,
  initializedAt: "2026-12-05",
  currentDate: "2027-01-15",
  season: 2027,
  teams: [{
    id: 147,
    name: "New York Yankees",
    abbreviation: "NYY",
    playerIds: [],
    payrollMillions: 200,
    payrollKnown: true,
  }],
  players: [],
  transactions: [],
  internationalFreeAgency: {
    modelVersion: 1,
    signingYear: 2027,
    initializedDate: "2026-12-05",
    signingPeriodStart: "2027-01-15",
    signingPeriodEnd: "2027-12-15",
    status: "open",
    prospects: [prospect],
    scoutingReports: [],
    scoutingResources: [],
    bonusPools: [],
    offers: [],
    signings: [],
    completedDate: null,
  },
} as GMUniverse;

const snapshot = structuredClone(world);

function evaluate(
  universe: GMUniverse = world,
  teamId = 147,
  prospectId = prospect.id
) {
  return evaluateInternationalSigningEligibility(
    universe,
    teamId,
    prospectId
  ).eligible;
}

check("Organization may sign eligible prospect", evaluate());

check(
  "Unknown organization rejected",
  !evaluate(world, 999)
);

check(
  "Unknown prospect rejected",
  !evaluate(world, 999)
);

const closed = structuredClone(world);
closed.internationalFreeAgency!.status = "completed";

check(
  "Completed signing period rejected",
  !evaluate(closed)
);

const early = structuredClone(world);
early.currentDate = "2027-01-14";

check(
  "Signing before opening rejected",
  !evaluate(early)
);

const late = structuredClone(world);
late.currentDate = "2027-12-16";

check(
  "Signing after deadline rejected",
  !evaluate(late)
);

const duplicate = structuredClone(world);
duplicate.internationalFreeAgency!.prospects.push(prospect);

check(
  "Duplicate prospect rejected",
  !evaluate(duplicate)
);

const signed = structuredClone(world);

signed.internationalFreeAgency!.signings.push({
  id: "test-signing",
  prospectId: prospect.id,
  playerId: prospect.id,
  teamId: 147,
  offerId: "test-offer",
  signingDate: world.currentDate,
  bonusMillions: 1.5,
});

check(
  "Duplicate signing rejected",
  !evaluate(signed)
);

const uninitialized = structuredClone(world);
delete uninitialized.internationalFreeAgency;

check(
  "Uninitialized signing period rejected",
  !evaluate(uninitialized)
);

assert.deepEqual(world, snapshot);
check("Original universe preserved", true);

console.log();
console.log("ELIGIBILITY CHECKS: " + passed + "/" + passed + " PASS");
console.log("INTERNATIONAL SIGNING ELIGIBILITY: PASS");
