import assert from "node:assert/strict";
import type { GMPlayer } from "../../src/lib/play-gm/universeTypes";
import {
  evaluateOutrightSalaryExposure,
} from "../../src/lib/play-gm/evaluateOutrightSalaryExposure";

function player(service: number | null): GMPlayer {
  return {
    id: 100,
    salaryMillions: 5,
    salaryType: "listed",
    assignmentRights: {
      majorLeagueServiceDays: service,
      previousCareerOutrights: 0,
      priorSeasonSuperTwo: false,
    },
  } as GMPlayer;
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const fullProtection = {
  remainingGuaranteedSalaryMillions: 5,
  guaranteedSalaryProtectedOnElectionMillions: 5,
};

const protectedResult = evaluateOutrightSalaryExposure(
  player(860),
  fullProtection
);

assert.equal(
  protectedResult.guaranteedSalaryAtRiskMillions,
  0
);
assert.equal(protectedResult.status, "no-exposure");
pass("Fully protected guaranteed salary has no exposure");

const forfeiture = evaluateOutrightSalaryExposure(
  player(516),
  {
    remainingGuaranteedSalaryMillions: 5,
    guaranteedSalaryProtectedOnElectionMillions: 0,
  }
);

assert.equal(
  forfeiture.guaranteedSalaryAtRiskMillions,
  5
);
assert.equal(forfeiture.status, "salary-at-risk");
pass("Full guaranteed salary forfeiture calculated");

const partial = evaluateOutrightSalaryExposure(
  player(516),
  {
    remainingGuaranteedSalaryMillions: 5,
    guaranteedSalaryProtectedOnElectionMillions: 2,
  }
);

assert.equal(
  partial.guaranteedSalaryAtRiskMillions,
  3
);
pass("Partial salary protection calculated");

const unknown = evaluateOutrightSalaryExposure(
  player(860)
);

assert.equal(
  unknown.guaranteedSalaryAtRiskMillions,
  null
);
assert.equal(unknown.status, "requires-review");
pass("Missing contractual protection remains unknown");

const unknownProtection =
  evaluateOutrightSalaryExposure(
    player(860),
    {
      remainingGuaranteedSalaryMillions: 5,
      guaranteedSalaryProtectedOnElectionMillions: null,
    }
  );

assert.equal(
  unknownProtection.guaranteedSalaryAtRiskMillions,
  null
);
pass("Unknown protection prevents exposure calculation");

const unknownGuarantee =
  evaluateOutrightSalaryExposure(
    player(860),
    {
      remainingGuaranteedSalaryMillions: null,
      guaranteedSalaryProtectedOnElectionMillions: 0,
    }
  );

assert.equal(
  unknownGuarantee.guaranteedSalaryAtRiskMillions,
  null
);
pass("Unknown guarantee prevents exposure calculation");

const noGuarantee = evaluateOutrightSalaryExposure(
  player(516),
  {
    remainingGuaranteedSalaryMillions: 0,
    guaranteedSalaryProtectedOnElectionMillions: null,
  }
);

assert.equal(
  noGuarantee.guaranteedSalaryAtRiskMillions,
  0
);
pass("Confirmed absence of guaranteed salary supported");

const ineligible = evaluateOutrightSalaryExposure(
  player(100),
  fullProtection
);

assert.equal(ineligible.status, "ineligible");
assert.equal(
  ineligible.guaranteedSalaryAtRiskMillions,
  null
);
pass("Ineligible election rights protected");

const unknownRights = evaluateOutrightSalaryExposure(
  player(null),
  fullProtection
);

assert.equal(unknownRights.status, "requires-review");
pass("Unknown election rights protected");

for (const amount of [-1, NaN, Infinity]) {
  assert.throws(
    () => evaluateOutrightSalaryExposure(
      player(860),
      {
        remainingGuaranteedSalaryMillions: amount,
        guaranteedSalaryProtectedOnElectionMillions: 0,
      }
    ),
    /Invalid guaranteed salary protection/
  );
}
pass("Invalid guaranteed compensation rejected");

assert.throws(
  () => evaluateOutrightSalaryExposure(
    player(860),
    {
      remainingGuaranteedSalaryMillions: 5,
      guaranteedSalaryProtectedOnElectionMillions: 6,
    }
  ),
  /Protected salary exceeds/
);
pass("Excessive salary protection rejected");

const multiYear = evaluateOutrightSalaryExposure(
  player(516),
  {
    remainingGuaranteedSalaryMillions: 15,
    guaranteedSalaryProtectedOnElectionMillions: 5,
  }
);

assert.equal(
  multiYear.guaranteedSalaryAtRiskMillions,
  10
);
pass("Remaining multiyear guarantees supported");

assert.equal(
  evaluateOutrightSalaryExposure(
    player(860)
  ).remainingGuaranteedSalaryMillions,
  null
);
pass("Listed annual salary not mistaken for guaranteed compensation");

const original = player(860);
const before = structuredClone(original);
const protectionBefore = structuredClone(fullProtection);

evaluateOutrightSalaryExposure(
  original,
  fullProtection
);

assert.deepEqual(original, before);
assert.deepEqual(fullProtection, protectionBefore);
pass("Original player and contract information preserved");

console.log("\nOUTRIGHT SALARY EXPOSURE TESTS: PASS");
