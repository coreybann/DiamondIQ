import assert from "node:assert/strict";
import type { GMPlayer } from "../../src/lib/play-gm/universeTypes";
import {
  evaluateOutrightRetainedSalary,
} from "../../src/lib/play-gm/evaluateOutrightRetainedSalary";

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
  remainingGuaranteedSalaryMillions: 15,
  guaranteedSalaryProtectedOnElectionMillions: 15,
};

const retained = evaluateOutrightRetainedSalary(
  player(860),
  fullProtection
);

assert.equal(retained.retainedSalaryMillions, 15);
assert.equal(retained.forfeitedSalaryMillions, 0);
assert.equal(retained.status, "retained");
pass("Fully protected guaranteed salary retained");

const forfeited = evaluateOutrightRetainedSalary(
  player(516),
  {
    remainingGuaranteedSalaryMillions: 10,
    guaranteedSalaryProtectedOnElectionMillions: 0,
  }
);

assert.equal(forfeited.retainedSalaryMillions, 0);
assert.equal(forfeited.forfeitedSalaryMillions, 10);
assert.equal(forfeited.status, "no-obligation");
pass("Fully forfeited salary creates no obligation");

const partial = evaluateOutrightRetainedSalary(
  player(516),
  {
    remainingGuaranteedSalaryMillions: 12,
    guaranteedSalaryProtectedOnElectionMillions: 4,
  }
);

assert.equal(partial.retainedSalaryMillions, 4);
assert.equal(partial.forfeitedSalaryMillions, 8);
pass("Partial retained salary calculated");

assert.equal(
  partial.retainedSalaryMillions! +
    partial.forfeitedSalaryMillions!,
  partial.remainingGuaranteedSalaryMillions
);
pass("Guaranteed compensation reconciles");

const unknown = evaluateOutrightRetainedSalary(
  player(860)
);

assert.equal(unknown.retainedSalaryMillions, null);
assert.equal(unknown.status, "requires-review");
pass("Unknown contractual obligations preserved");

const unknownProtection = evaluateOutrightRetainedSalary(
  player(860),
  {
    remainingGuaranteedSalaryMillions: 10,
    guaranteedSalaryProtectedOnElectionMillions: null,
  }
);

assert.equal(
  unknownProtection.retainedSalaryMillions,
  null
);
pass("Unknown salary protection prevents calculation");

const noGuarantee = evaluateOutrightRetainedSalary(
  player(516),
  {
    remainingGuaranteedSalaryMillions: 0,
    guaranteedSalaryProtectedOnElectionMillions: null,
  }
);

assert.equal(noGuarantee.retainedSalaryMillions, 0);
assert.equal(noGuarantee.status, "no-obligation");
pass("Confirmed absence of guarantees supported");

const ineligible = evaluateOutrightRetainedSalary(
  player(100),
  fullProtection
);

assert.equal(ineligible.status, "ineligible");
assert.equal(ineligible.retainedSalaryMillions, null);
pass("Ineligible free-agency elections protected");

const unknownRights = evaluateOutrightRetainedSalary(
  player(null),
  fullProtection
);

assert.equal(unknownRights.status, "requires-review");
pass("Unknown election rights protected");

assert.throws(
  () => evaluateOutrightRetainedSalary(
    player(860),
    {
      remainingGuaranteedSalaryMillions: 5,
      guaranteedSalaryProtectedOnElectionMillions: 10,
    }
  ),
  /Protected salary exceeds/
);
pass("Invalid retained salary rejected");

const fractional = evaluateOutrightRetainedSalary(
  player(516),
  {
    remainingGuaranteedSalaryMillions: 7.125,
    guaranteedSalaryProtectedOnElectionMillions: 2.375,
  }
);

assert.equal(fractional.retainedSalaryMillions, 2.375);
assert.equal(fractional.forfeitedSalaryMillions, 4.75);
pass("Fractional salary obligations calculated");

assert.equal(
  evaluateOutrightRetainedSalary(
    player(860)
  ).retainedSalaryMillions,
  null
);
pass("Listed annual salary not assumed to be guaranteed");

const original = player(860);
const before = structuredClone(original);
const protectionBefore = structuredClone(fullProtection);

evaluateOutrightRetainedSalary(
  original,
  fullProtection
);

assert.deepEqual(original, before);
assert.deepEqual(fullProtection, protectionBefore);
pass("Original player and contract protections preserved");

console.log("\nOUTRIGHT RETAINED SALARY TESTS: PASS");
