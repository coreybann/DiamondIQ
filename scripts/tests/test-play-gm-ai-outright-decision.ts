import assert from "node:assert/strict";
import type { GMPlayer } from "../../src/lib/play-gm/universeTypes";
import {
  evaluateAIOutrightPlayerDecision,
  type AIOutrightDecisionContext,
} from "../../src/lib/play-gm/evaluateAIOutrightPlayerDecision";

function player(
  service: number | null,
  outrights = 0,
  superTwo = false
): GMPlayer {
  return {
    id: 100,
    salaryMillions: 5,
    assignmentRights: {
      majorLeagueServiceDays: service,
      previousCareerOutrights: outrights,
      priorSeasonSuperTwo: superTwo,
    },
  } as GMPlayer;
}

const market: AIOutrightDecisionContext = {
  projectedWar: 1.5,
  marketAnnualSalaryMillions: 4,
  mlbReturnProbability: 0.3,
  guaranteedSalaryAtRiskMillions: 0,
};

function pass(label: string) {
  console.log(`${label}: PASS`);
}

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(100), market
  ).decision,
  "accept-assignment"
);
pass("Unrestricted assignment accepted");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(516), market
  ).decision,
  "elect-free-agency"
);
pass("Eligible productive player elects free agency");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(860), market
  ).decision,
  "elect-free-agency"
);
pass("Veteran pursues favorable market");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(516),
    {
      ...market,
      guaranteedSalaryAtRiskMillions: 5,
    }
  ).decision,
  "accept-assignment"
);
pass("Potential salary forfeiture discourages election");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(516),
    {
      ...market,
      mlbReturnProbability: 0.85,
    }
  ).decision,
  "accept-assignment"
);
pass("Strong organizational return opportunity preferred");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(860),
    {
      ...market,
      marketAnnualSalaryMillions: 0.5,
      mlbReturnProbability: 0.1,
    }
  ).decision,
  "refuse-consent"
);
pass("Veteran protects contractual rights");

const veteranAcceptance =
  evaluateAIOutrightPlayerDecision(
    player(860),
    {
      ...market,
      mlbReturnProbability: 0.9,
    }
  );

assert.equal(
  veteranAcceptance.decision,
  "accept-assignment"
);

assert.equal(veteranAcceptance.writtenConsent, true);
pass("Veteran voluntary consent generated");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(100, 1), market
  ).decision,
  "elect-free-agency"
);
pass("Repeat outright election considered");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(516),
    {
      ...market,
      projectedWar: -0.5,
    }
  ).decision,
  "accept-assignment"
);
pass("Weak performance discourages market election");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(null), market
  ).requiresReview,
  true
);
pass("Unknown assignment rights protected");

for (const key of [
  "projectedWar",
  "marketAnnualSalaryMillions",
  "mlbReturnProbability",
  "guaranteedSalaryAtRiskMillions",
] as const) {
  const result = evaluateAIOutrightPlayerDecision(
    player(516),
    {
      ...market,
      [key]: null,
    }
  );

  assert.equal(result.decision, null);
  assert.equal(result.requiresReview, true);
}
pass("Incomplete decision information protected");

assert.equal(
  evaluateAIOutrightPlayerDecision(
    player(100),
    {
      projectedWar: null,
      marketAnnualSalaryMillions: null,
      mlbReturnProbability: null,
      guaranteedSalaryAtRiskMillions: null,
    }
  ).decision,
  "accept-assignment"
);
pass("Unrestricted assignments need no market projection");

for (const probability of [-0.1, 1.1, NaN]) {
  assert.throws(
    () => evaluateAIOutrightPlayerDecision(
      player(860),
      {
        ...market,
        mlbReturnProbability: probability,
      }
    ),
    /Invalid outright decision context/
  );
}
pass("Invalid decision probabilities rejected");

assert.throws(
  () => evaluateAIOutrightPlayerDecision(
    player(860),
    {
      ...market,
      guaranteedSalaryAtRiskMillions: -1,
    }
  ),
  /Invalid outright decision context/
);
pass("Invalid financial exposure rejected");

const original = player(860);
const before = structuredClone(original);
const contextBefore = structuredClone(market);

assert.deepEqual(
  evaluateAIOutrightPlayerDecision(original, market),
  evaluateAIOutrightPlayerDecision(original, market)
);
pass("Consistent player decisions generated");

assert.deepEqual(original, before);
assert.deepEqual(market, contextBefore);
pass("Original player and market information preserved");

console.log("\nAI OUTRIGHT PLAYER DECISION TESTS: PASS");
