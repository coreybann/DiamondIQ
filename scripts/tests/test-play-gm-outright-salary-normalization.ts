import assert from "node:assert/strict";
import {
  normalizeOutrightSalaryExposure,
} from "../../src/lib/play-gm/normalizeOutrightSalaryExposure";
import {
  evaluateFreeAgentValue,
} from "../../src/lib/play-gm/evaluateFreeAgentValue";

function valuation(playerId: number, years: number) {
  const base = evaluateFreeAgentValue(
    {
      playerId,
      age: 30,
      position: "SS",
      war2025_2026: 4,
    },
    new Map()
  );

  return {
    ...base,
    marketContract: {
      ...base.marketContract,
      years,
    },
  };
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const risks = new Map<number, number | null>([
  [100, 12],
  [200, 5],
  [300, 0],
  [400, null],
  [500, 8],
  [600, 0],
]);

const valuations = [
  valuation(100, 3),
  valuation(200, 1),
  valuation(300, 4),
  valuation(400, 2),
];

const riskBefore = structuredClone(risks);
const valuationBefore = structuredClone(valuations);

const result = normalizeOutrightSalaryExposure(
  risks,
  valuations
);

assert.equal(
  result.annualizedRiskByPlayer.get(100),
  4
);
pass("Multiyear salary exposure annualized");

assert.equal(
  result.annualizedRiskByPlayer.get(200),
  5
);
pass("Single-year exposure preserved");

assert.equal(
  result.annualizedRiskByPlayer.get(300),
  0
);
pass("Confirmed zero exposure preserved");

assert.equal(
  result.annualizedRiskByPlayer.get(400),
  null
);
pass("Unknown salary exposure preserved");

assert.equal(
  result.annualizedRiskByPlayer.get(500),
  null
);
pass("Missing market duration prevents normalization");

assert.equal(
  result.annualizedRiskByPlayer.get(600),
  0
);
pass("Zero exposure requires no market duration");

const evaluation = result.evaluations.find(
  entry => entry.playerId === 100
);

assert.equal(
  evaluation?.totalSalaryAtRiskMillions,
  12
);
assert.equal(evaluation?.marketContractYears, 3);
pass("Original financial exposure retained");

assert.equal(result.summary.evaluated, 6);
assert.equal(result.summary.normalized, 4);
assert.equal(result.summary.requiresReview, 2);
pass("Normalization coverage summarized");

const fractional = normalizeOutrightSalaryExposure(
  new Map([[100, 10]]),
  [valuation(100, 3)]
);

assert.equal(
  fractional.annualizedRiskByPlayer.get(100),
  3.333333
);
pass("Fractional annual exposure calculated");

for (const years of [0, -1, 1.5, NaN]) {
  assert.throws(
    () => normalizeOutrightSalaryExposure(
      risks,
      [valuation(100, years)]
    ),
    /Invalid market contract duration/
  );
}
pass("Invalid contract durations rejected");

for (const risk of [-1, NaN, Infinity]) {
  assert.throws(
    () => normalizeOutrightSalaryExposure(
      new Map([[100, risk]]),
      valuations
    ),
    /Invalid total salary exposure/
  );
}
pass("Invalid financial exposure rejected");

assert.throws(
  () => normalizeOutrightSalaryExposure(
    risks,
    [valuation(100, 2), valuation(100, 3)]
  ),
  /Duplicate salary exposure valuation/
);
pass("Duplicate market valuations rejected");

const empty = normalizeOutrightSalaryExposure(
  new Map(),
  []
);

assert.equal(empty.summary.evaluated, 0);
pass("Empty salary exposure index supported");

assert.deepEqual(risks, riskBefore);
assert.deepEqual(valuations, valuationBefore);
pass("Original financial and market inputs preserved");

console.log(
  "\nOUTRIGHT SALARY NORMALIZATION TESTS: PASS"
);
