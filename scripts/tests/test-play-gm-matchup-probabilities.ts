import assert from "node:assert/strict";

import {
  buildPerformanceProfile,
  validateOutcomeRates,
  LEAGUE_AVERAGE_RATES,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

import {
  calculateMatchupProbabilities,
  simulatePlateAppearance,
} from "../../src/lib/play-gm/calculateMatchupProbabilities";

import {
  createSimulationRandom,
} from "../../src/lib/play-gm/simulationRandom";

function pass(label: string) {
  console.log(label + ": PASS");
}

const averageHitter = buildPerformanceProfile(100, null);
const averagePitcher = buildPerformanceProfile(200, null);

const average = calculateMatchupProbabilities(
  averageHitter,
  averagePitcher
);

for (const key of Object.keys(average) as
  (keyof typeof average)[]) {
  assert.ok(
    Math.abs(
      average[key] - LEAGUE_AVERAGE_RATES[key]
    ) < 0.000001
  );
}

pass("Average matchup reproduces league baseline");

const powerHitter = buildPerformanceProfile(101, {
  plateAppearances: 600,
  strikeouts: 150,
  walks: 75,
  hitByPitch: 5,
  hits: 165,
  doubles: 30,
  triples: 2,
  homeRuns: 50,
});

const weakPitcher = buildPerformanceProfile(201, {
  plateAppearances: 600,
  strikeouts: 100,
  walks: 70,
  hitByPitch: 5,
  hits: 175,
  doubles: 35,
  triples: 3,
  homeRuns: 40,
});

const strongPitcher = buildPerformanceProfile(202, {
  plateAppearances: 600,
  strikeouts: 210,
  walks: 40,
  hitByPitch: 4,
  hits: 100,
  doubles: 18,
  triples: 1,
  homeRuns: 10,
});

const neutral = calculateMatchupProbabilities(
  powerHitter,
  averagePitcher
);

for (const key of Object.keys(neutral) as
  (keyof typeof neutral)[]) {
  assert.ok(
    Math.abs(
      neutral[key] - powerHitter.rates[key]
    ) < 0.000001
  );
}

pass("Average pitcher preserves hitter probabilities");

const favorable = calculateMatchupProbabilities(
  powerHitter,
  weakPitcher
);

const difficult = calculateMatchupProbabilities(
  powerHitter,
  strongPitcher
);

assert.ok(
  favorable["home-run"] > difficult["home-run"]
);

pass("Pitcher quality affects home run probability");

assert.ok(
  difficult.strikeout > favorable.strikeout
);

pass("Strikeout ability affects matchup probability");

validateOutcomeRates(neutral);
validateOutcomeRates(favorable);
validateOutcomeRates(difficult);

pass("Matchup probabilities remain normalized");

const first = createSimulationRandom("matchup-test");
const second = createSimulationRandom("matchup-test");

assert.deepEqual(
  Array.from({ length: 100 }, () =>
    simulatePlateAppearance(
      powerHitter, strongPitcher, first
    )
  ),
  Array.from({ length: 100 }, () =>
    simulatePlateAppearance(
      powerHitter, strongPitcher, second
    )
  )
);

pass("Plate appearance outcomes reproducible");

const random = createSimulationRandom(
  "matchup-distribution"
);

let homeRuns = 0;
const attempts = 100000;

for (let i = 0; i < attempts; i++) {
  if (
    simulatePlateAppearance(
      powerHitter, weakPitcher, random
    ) === "home-run"
  ) {
    homeRuns++;
  }
}

const actual = homeRuns / attempts;
const expected = favorable["home-run"];

assert.ok(
  Math.abs(actual - expected) < 0.005
);

console.log(
  "Simulated HR rate:",
  (actual * 100).toFixed(2) + "%"
);

console.log(
  "Expected HR rate:",
  (expected * 100).toFixed(2) + "%"
);

pass("Simulated outcomes match calculated probabilities");

assert.throws(() =>
  calculateMatchupProbabilities(
    {
      ...powerHitter,
      rates: {
        ...powerHitter.rates,
        strikeout: -1,
      },
    },
    strongPitcher
  )
);

pass("Invalid matchup profiles rejected");

console.log("ALL 8 MATCHUP PROBABILITY CHECKS PASSED");
