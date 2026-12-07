import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  resolveAIOutrightPlayerDecision,
} from "../../src/lib/play-gm/resolveAIOutrightPlayerDecision";
import {
  canSignFreeAgent,
} from "../../src/lib/play-gm/canSignFreeAgent";
import type {
  AIOutrightDecisionContext,
} from "../../src/lib/play-gm/evaluateAIOutrightPlayerDecision";

function fixture(): GMUniverse {
  return {
    schemaVersion: 1,
    initializedAt: "2026-11-14",
    currentDate: "2026-11-18",
    season: 2027,

    teams: [{
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [100],
      payrollMillions: 120,
      payrollKnown: true,
    }],

    players: [{
      id: 100,
      name: "Test Player",
      age: 25,
      position: "SS",
      bats: "R",
      throws: "R",
      organizationId: 147,
      rosterStatus: "designated-for-assignment",
      onFortyMan: false,
      onActiveRoster: false,
      salaryMillions: 1.5,
      salaryType: "listed",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
      assignmentRights: {
        majorLeagueServiceDays: 100,
        previousCareerOutrights: 0,
        priorSeasonSuperTwo: false,
      },
    }],

    transactions: [],

    dfaRecords: [{
      id: "dfa-1",
      playerId: 100,
      teamId: 147,
      designationDate: "2026-11-14",
      resolutionDeadline: "2026-11-21",
      status: "cleared-waivers",
      waiverStartDate: "2026-11-15",
      waiverDeadline: "2026-11-17",
      resolvedDate: null,
      acquiringTeamId: null,
      salaryMillionsAtDesignation: 1.5,
    }],

    waiverClaims: [],
  };
}


const market: AIOutrightDecisionContext = {
  projectedWar: 1.5,
  marketAnnualSalaryMillions: 4,
  mlbReturnProbability: 0.3,
  guaranteedSalaryAtRiskMillions: 0,
};

function withService(days: number): GMUniverse {
  const universe = fixture();

  universe.players[0]
    .assignmentRights!.majorLeagueServiceDays = days;

  return universe;
}

function resolve(
  universe = fixture(),
  context = market
) {
  return resolveAIOutrightPlayerDecision(
    universe,
    "dfa-1",
    context
  );
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const original = fixture();
const before = structuredClone(original);
const unrestricted = resolve(original);

assert.equal(unrestricted.status, "outrighted");
assert.equal(unrestricted.executed, true);
assert.equal(
  unrestricted.universe.players[0].rosterStatus,
  "minor-league"
);
pass("Unrestricted AI assignment executed");

assert.equal(
  unrestricted.universe.dfaRecords![0].status,
  "outrighted"
);
pass("Assignment resolves DFA record");

const election = resolve(withService(516));

assert.equal(election.status, "elected-free-agency");
assert.equal(election.executed, true);
assert.equal(
  election.universe.players[0].organizationId,
  null
);
pass("AI free-agency election executed");

assert.equal(
  canSignFreeAgent(election.universe, 100).eligible,
  true
);
pass("Elected player enters signing market");

assert.equal(
  election.universe.retainedSalaryObligations!.length,
  1
);
pass("Election salary obligation preserved");

const acceptance = resolve(
  withService(516),
  {
    ...market,
    guaranteedSalaryAtRiskMillions: 5,
  }
);

assert.equal(acceptance.status, "outrighted");
assert.equal(
  acceptance.universe.players[0]
    .assignmentRights?.deferredOutrightElection?.status,
  "pending"
);
pass("Voluntary acceptance retains deferred election");

const veteran = resolve(
  withService(860),
  {
    ...market,
    mlbReturnProbability: 0.9,
  }
);

assert.equal(veteran.status, "outrighted");
assert.equal(veteran.decision.writtenConsent, true);
pass("Veteran consent integrated into execution");

const refusalUniverse = withService(860);

const refusal = resolve(
  refusalUniverse,
  {
    ...market,
    marketAnnualSalaryMillions: 0.5,
    mlbReturnProbability: 0.1,
  }
);

assert.equal(refusal.status, "consent-refused");
assert.equal(refusal.executed, false);
assert.equal(refusal.universe, refusalUniverse);
assert.equal(
  refusal.universe.dfaRecords![0].status,
  "cleared-waivers"
);
pass("Refused consent prevents unauthorized assignment");

const unknown = fixture();
unknown.players[0].assignmentRights = undefined;

const review = resolve(unknown);

assert.equal(review.status, "requires-review");
assert.equal(review.executed, false);
assert.equal(review.universe, unknown);
pass("Unknown rights prevent automatic execution");

const missingMarket = resolve(
  withService(516),
  {
    ...market,
    marketAnnualSalaryMillions: null,
  }
);

assert.equal(missingMarket.status, "requires-review");
assert.equal(missingMarket.executed, false);
pass("Incomplete market information prevents execution");

assert.throws(
  () => resolve(unrestricted.universe),
  /must clear waivers/
);
pass("Duplicate assignment prevented");

assert.throws(
  () => resolve(election.universe),
  /must clear waivers/
);
pass("Duplicate election prevented");

const pending = fixture();
pending.dfaRecords![0].status = "on-waivers";

assert.throws(
  () => resolve(pending),
  /must clear waivers/
);
pass("Premature decision resolution prevented");

const expired = fixture();
expired.currentDate = "2026-11-22";

assert.throws(
  () => resolve(expired),
  /deadline has passed/
);
pass("DFA resolution deadline enforced");

const invalidOwnership = fixture();
invalidOwnership.players[0].organizationId = 111;

assert.throws(
  () => resolve(invalidOwnership),
  /Invalid outright decision ownership/
);
pass("Invalid ownership rejected");

const invalidRoster = fixture();
invalidRoster.players[0].onFortyMan = true;

assert.throws(
  () => resolve(invalidRoster),
  /Invalid outright decision roster status/
);
pass("Invalid roster status rejected");

assert.throws(
  () => resolveAIOutrightPlayerDecision(
    fixture(), "missing-record", market
  ),
  /Invalid DFA record/
);
pass("Unknown DFA record rejected");

assert.deepEqual(original, before);
pass("Original universe preserved");

console.log("\\nAI OUTRIGHT DECISION RESOLUTION TESTS: PASS");
