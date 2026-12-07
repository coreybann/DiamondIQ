import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  evaluatePlayerRetirement,
} from "../../src/lib/play-gm/evaluatePlayerRetirement";

let passed = 0;

function pass(message: string) {
  passed++;
  console.log(`${message}: PASS`);
}

type Player = GMUniverse["players"][number];

const veteran: Player = {
  id: 920001,
  name: "Retirement Test",
  age: 38,
  position: "1B",
  bats: "R",
  throws: "R",
  organizationId: null,
  rosterStatus: "free-agent",
  onFortyMan: false,
  onActiveRoster: false,
  salaryMillions: null,
  salaryType: "unknown",
  contractStatus: "free-agent",
  prospectProjectionScore: null,
  prospectDevelopmentScore: null,
};

const snapshot = structuredClone(veteran);

const season = 2028;
const seed = "retirement-test-franchise";

function evaluate(
  player: Player
) {
  return evaluatePlayerRetirement(
    player,
    season,
    seed
  );
}

const young = evaluate({
  ...veteran,
  age: 24,
});

assert.equal(young.eligible, false);
assert.equal(young.decision, "continue");

pass("Young players protected from age-based retirement");

const unknown = evaluate({
  ...veteran,
  age: null,
});

assert.equal(unknown.decision, "review");
assert.equal(unknown.eligible, false);

pass("Unknown player ages require review");

const invalid = evaluate({
  ...veteran,
  age: -1,
});

assert.equal(invalid.decision, "review");

pass("Invalid player ages cannot trigger retirement");

const age34 = evaluate({
  ...veteran,
  age: 34,
});

const age38 = evaluate(veteran);

const age42 = evaluate({
  ...veteran,
  age: 42,
});

assert.ok(
  age34.probability < age38.probability
);

assert.ok(
  age38.probability < age42.probability
);

pass("Retirement probability increases with age");

assert.equal(age38.eligible, true);
assert.equal(age38.probability, 0.45);

pass("Veteran free agents receive retirement evaluation");

const contracted: Player = {
  ...veteran,
  organizationId: 147,
  rosterStatus: "active",
  onFortyMan: true,
  onActiveRoster: true,
  salaryMillions: 10,
  salaryType: "simulated",
  contractStatus: "guaranteed",
  contractTerms: {
    startSeason: 2027,
    endSeason: 2029,
    guaranteedYears: 3,
    annualSalaryMillions: 10,
    signedDate: "2026-12-01",
    source: "simulated-contract",
  },
};

assert.equal(
  evaluate(contracted).decision,
  "protected"
);

pass("Active guaranteed contracts protected");

const expired: Player = {
  ...contracted,
  contractTerms: {
    ...contracted.contractTerms!,
    endSeason: 2027,
    guaranteedYears: 1,
  },
};

assert.equal(
  evaluate(expired).eligible,
  true
);

pass("Expired contracts permit retirement evaluation");

assert.ok(
  evaluate(expired).probability <
    age38.probability
);

pass("Active roster veterans have lower retirement probability");

const minorLeague: Player = {
  ...expired,
  rosterStatus: "minor-league",
  onFortyMan: false,
  onActiveRoster: false,
};

assert.ok(
  evaluate(minorLeague).probability >
    evaluate(expired).probability
);

pass("Older minor league players receive elevated retirement probability");

for (const status of [
  "pending",
  "exercised",
] as const) {
  const optionPlayer: Player = {
    ...expired,
    contractOption: {
      optionYear: 2028,
      status,
    } as NonNullable<Player["contractOption"]>,
  };

  assert.equal(
    evaluate(optionPlayer).decision,
    "protected"
  );

  pass(`Contract option retirement protection: ${status}`);
}

assert.equal(
  evaluate({
    ...contracted,
    contractTerms: undefined,
  }).decision,
  "review"
);

pass("Unknown organization commitments require review");

assert.equal(
  evaluate({
    ...expired,
    rosterStatus: "designated-for-assignment",
  }).decision,
  "protected"
);

pass("Designated players protected from retirement processing");

assert.deepEqual(
  evaluate(veteran),
  evaluate(veteran)
);

pass("Retirement decisions are deterministic");

assert.notEqual(
  evaluatePlayerRetirement(
    veteran,
    2028,
    "different-franchise"
  ).randomDraw,
  age38.randomDraw
);

pass("Independent franchises receive independent retirement draws");

assert.notEqual(
  evaluatePlayerRetirement(
    veteran,
    2029,
    seed
  ).randomDraw,
  age38.randomDraw
);

pass("Retirement decisions vary across seasons");

let retirements = 0;
let continuing = 0;

for (let id = 930000; id < 930200; id++) {
  const result = evaluate({
    ...veteran,
    id,
  });

  if (result.decision === "retire") {
    retirements++;
  } else {
    continuing++;
  }
}

assert.ok(retirements > 0);
assert.ok(continuing > 0);

pass("Veteran retirement decisions vary across players");

assert.ok(
  evaluate({
    ...veteran,
    age: 50,
  }).probability <= 0.98
);

pass("Retirement probabilities remain bounded");

assert.throws(() =>
  evaluatePlayerRetirement(
    veteran,
    0,
    seed
  )
);

assert.throws(() =>
  evaluatePlayerRetirement(
    veteran,
    season,
    ""
  )
);

pass("Invalid retirement evaluation inputs rejected");

assert.deepEqual(
  JSON.parse(JSON.stringify(age38)),
  age38
);

pass("Retirement decisions survive save serialization");

assert.deepEqual(veteran, snapshot);

pass("Original player records remain unchanged");

console.log();
console.log("Sample retirements:", retirements);
console.log("Sample continuing careers:", continuing);
console.log(`ALL ${passed} RETIREMENT DECISION CHECKS PASSED`);
