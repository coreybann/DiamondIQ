import assert from "node:assert/strict";
import type {
  GMRetainedSalaryObligation,
} from "../../src/lib/play-gm/retainedSalaryTypes";
import type {
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";
import {
  evaluateOutrightRetainedSalary,
} from "../../src/lib/play-gm/evaluateOutrightRetainedSalary";
import {
  applyOutrightRetainedSalaryEvaluation,
} from "../../src/lib/play-gm/applyOutrightRetainedSalaryEvaluation";

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const obligation: GMRetainedSalaryObligation = {
  id: "obligation-1",
  teamId: 147,
  playerId: 100,
  sourceRecordId: "dfa-1",
  source: "outright-election",
  season: 2027,
  createdDate: "2026-11-18",
  annualSalaryMillions: 5,
  retainedSalaryMillions: null,
  status: "requires-review",
};

const player = {
  id: 100,
  salaryMillions: 5,
  assignmentRights: {
    majorLeagueServiceDays: 860,
    previousCareerOutrights: 0,
    priorSeasonSuperTwo: false,
  },
} as GMPlayer;

const evaluation = evaluateOutrightRetainedSalary(
  player,
  {
    remainingGuaranteedSalaryMillions: 15,
    guaranteedSalaryProtectedOnElectionMillions: 15,
  }
);

const before = structuredClone(obligation);
const evaluationBefore = structuredClone(evaluation);

const result = applyOutrightRetainedSalaryEvaluation(
  obligation,
  evaluation
);

assert.equal(result.remainingGuaranteedSalaryMillions, 15);
assert.equal(result.totalRetainedSalaryMillions, 15);
pass("Multiyear retained obligation recorded");

assert.equal(result.totalForfeitedSalaryMillions, 0);
pass("Forfeited compensation recorded separately");

assert.equal(result.annualSalaryMillions, 5);
assert.equal(result.retainedSalaryMillions, null);
pass("Multiyear obligation not charged to one season");

assert.equal(result.status, "requires-review");
pass("Annual payment allocation remains unresolved");

assert.equal(result.id, obligation.id);
assert.equal(result.teamId, obligation.teamId);
assert.equal(result.sourceRecordId, obligation.sourceRecordId);
pass("Original obligation identity preserved");

const forfeited = applyOutrightRetainedSalaryEvaluation(
  obligation,
  evaluateOutrightRetainedSalary(player, {
    remainingGuaranteedSalaryMillions: 15,
    guaranteedSalaryProtectedOnElectionMillions: 0,
  })
);

assert.equal(forfeited.totalRetainedSalaryMillions, 0);
assert.equal(forfeited.totalForfeitedSalaryMillions, 15);
assert.equal(forfeited.retainedSalaryMillions, 0);
assert.equal(forfeited.status, "resolved");
pass("Fully forfeited compensation resolves obligation");

const partial = applyOutrightRetainedSalaryEvaluation(
  obligation,
  evaluateOutrightRetainedSalary(player, {
    remainingGuaranteedSalaryMillions: 15,
    guaranteedSalaryProtectedOnElectionMillions: 6,
  })
);

assert.equal(partial.totalRetainedSalaryMillions, 6);
assert.equal(partial.totalForfeitedSalaryMillions, 9);
pass("Partial retained compensation recorded");

const unknown = applyOutrightRetainedSalaryEvaluation(
  obligation,
  evaluateOutrightRetainedSalary(player)
);

assert.equal(unknown.totalRetainedSalaryMillions, null);
assert.equal(unknown.retainedSalaryMillions, null);
assert.equal(unknown.status, "requires-review");
pass("Unknown obligations preserved");

assert.throws(
  () => applyOutrightRetainedSalaryEvaluation(
    { ...obligation, source: "trade" },
    evaluation
  ),
  /Invalid outright salary obligation source/
);
pass("Unrelated obligation sources protected");

assert.throws(
  () => applyOutrightRetainedSalaryEvaluation(
    { ...obligation, playerId: 200 },
    evaluation
  ),
  /player mismatch/
);
pass("Incorrect player association rejected");

assert.throws(
  () => applyOutrightRetainedSalaryEvaluation(
    obligation,
    { ...evaluation, eligible: false }
  ),
  /Ineligible outright salary evaluation/
);
pass("Ineligible salary evaluations rejected");

assert.throws(
  () => applyOutrightRetainedSalaryEvaluation(
    result,
    evaluation
  ),
  /already evaluated/
);
pass("Previously evaluated obligations protected");

assert.throws(
  () => applyOutrightRetainedSalaryEvaluation(
    obligation,
    { ...evaluation, status: "retained", retainedSalaryMillions: 20 }
  ),
  /does not reconcile/
);
pass("Inconsistent guaranteed compensation rejected");

assert.throws(
  () => applyOutrightRetainedSalaryEvaluation(
    obligation,
    { ...evaluation, status: "retained", retainedSalaryMillions: -1 }
  ),
  /Invalid retained salary evaluation/
);
pass("Invalid financial amounts rejected");

assert.deepEqual(obligation, before);
assert.deepEqual(evaluation, evaluationBefore);
pass("Original obligation and evaluation preserved");

console.log("\nOUTRIGHT RETAINED LEDGER TESTS: PASS");
