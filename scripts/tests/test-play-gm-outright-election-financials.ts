import assert from "node:assert/strict";
import type { GMPlayer } from "../../src/lib/play-gm/universeTypes";
import {
  evaluateOutrightElectionFinancials,
} from "../../src/lib/play-gm/evaluateOutrightElectionFinancials";

function fixture(
  service: number | null,
  outrights = 0,
  salary: number | null = 5
): GMPlayer {
  return {
    id: 100,
    salaryMillions: salary,
    assignmentRights: {
      majorLeagueServiceDays: service,
      previousCareerOutrights: outrights,
      priorSeasonSuperTwo: false,
    },
  } as GMPlayer;
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const unrestricted =
  evaluateOutrightElectionFinancials(fixture(100));

assert.equal(unrestricted.eligible, false);
assert.equal(unrestricted.financialTreatment, "ineligible");
pass("Ineligible player cannot elect free agency");

const arbitration =
  evaluateOutrightElectionFinancials(fixture(516));

assert.equal(arbitration.eligible, true);
assert.equal(arbitration.veteranProtection, false);
assert.equal(
  arbitration.financialTreatment,
  "evaluate-contract-forfeiture"
);
pass("Three-year election financial path identified");

const belowVeteran =
  evaluateOutrightElectionFinancials(fixture(859));

assert.equal(belowVeteran.veteranProtection, false);
pass("Below five-year threshold recognized");

const veteran =
  evaluateOutrightElectionFinancials(fixture(860));

assert.equal(veteran.eligible, true);
assert.equal(veteran.veteranProtection, true);
assert.equal(
  veteran.financialTreatment,
  "evaluate-retained-obligation"
);
pass("Veteran salary protection recognized");

const repeat =
  evaluateOutrightElectionFinancials(fixture(100, 1));

assert.equal(repeat.eligible, true);
assert.equal(
  repeat.financialTreatment,
  "evaluate-contract-forfeiture"
);
pass("Repeat outright election recognized");

const unknownService =
  evaluateOutrightElectionFinancials(fixture(null, 1));

assert.equal(unknownService.eligible, true);
assert.equal(unknownService.veteranProtection, null);
assert.equal(
  unknownService.financialTreatment,
  "requires-review"
);
pass("Unknown service prevents financial assumptions");

const unknownSalary =
  evaluateOutrightElectionFinancials(
    fixture(860, 0, null)
  );

assert.equal(unknownSalary.salaryKnown, false);
assert.equal(
  unknownSalary.currentAnnualSalaryMillions,
  null
);
pass("Unknown salary remains unknown");

const zeroSalary =
  evaluateOutrightElectionFinancials(
    fixture(860, 0, 0)
  );

assert.equal(zeroSalary.salaryKnown, true);
pass("Known zero salary distinguished from unknown");

for (const result of [
  unrestricted,
  arbitration,
  veteran,
  repeat,
  unknownService,
  unknownSalary,
]) {
  assert.equal(
    result.canAutomaticallyRemoveSalary,
    false
  );
}

pass("Unverified salary removal prevented");

assert.equal(veteran.requiresContractReview, true);
assert.equal(arbitration.requiresContractReview, true);
pass("Contract obligations require evaluation");

for (const salary of [-1, NaN, Infinity]) {
  assert.throws(
    () => evaluateOutrightElectionFinancials(
      fixture(860, 0, salary)
    ),
    /Invalid player salary/
  );
}

pass("Invalid salary values rejected");

const original = fixture(860);
const before = structuredClone(original);

evaluateOutrightElectionFinancials(original);

assert.deepEqual(original, before);
pass("Original player preserved");

console.log(
  "\nOUTRIGHT ELECTION FINANCIAL TESTS: PASS"
);
