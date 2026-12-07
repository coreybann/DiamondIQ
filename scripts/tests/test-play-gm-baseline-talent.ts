import assert from "node:assert/strict";

import {
  evaluateBaselineTalent,
  clampTalentRating,
} from "../../src/lib/play-gm/evaluateBaselineTalent";

import {
  LEAGUE_AVERAGE_RATES,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

import type {
  GMPerformanceProfile,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

function pass(message: string) {
  console.log(message + ": PASS");
}

const average: GMPerformanceProfile = {
  playerId: 1,
  sampleSize: 600,
  source: "observed",
  rates: { ...LEAGUE_AVERAGE_RATES },
};

const averageHitter =
  evaluateBaselineTalent(average, "hitter");

assert.equal(averageHitter.talent, 50);
assert.equal(averageHitter.productionIndex, 100);

pass("League-average hitter receives 50 talent");

const averagePitcher =
  evaluateBaselineTalent(average, "pitcher");

assert.equal(averagePitcher.talent, 50);
assert.equal(averagePitcher.productionIndex, 100);

pass("League-average pitcher receives 50 talent");

const strongHitter: GMPerformanceProfile = {
  ...average,
  playerId: 2,
  rates: {
    ...average.rates,
    walk: average.rates.walk + 0.03,
    "home-run":
      average.rates["home-run"] + 0.03,
    "ball-in-play-out":
      average.rates["ball-in-play-out"] - 0.06,
  },
};

const weakHitter: GMPerformanceProfile = {
  ...average,
  playerId: 3,
  rates: {
    ...average.rates,
    walk: average.rates.walk - 0.03,
    "home-run":
      average.rates["home-run"] - 0.02,
    "ball-in-play-out":
      average.rates["ball-in-play-out"] + 0.05,
  },
};

const strongRating =
  evaluateBaselineTalent(strongHitter, "hitter");

const weakRating =
  evaluateBaselineTalent(weakHitter, "hitter");

assert.ok(strongRating.talent > 50);

pass("Above-average hitter receives higher talent");

assert.ok(weakRating.talent < 50);

pass("Below-average hitter receives lower talent");

const strongPitcher: GMPerformanceProfile = {
  ...average,
  playerId: 4,
  rates: {
    ...average.rates,
    strikeout: average.rates.strikeout + 0.06,
    walk: average.rates.walk - 0.02,
    "home-run":
      average.rates["home-run"] - 0.01,
    single: average.rates.single - 0.03,
  },
};

const weakPitcher: GMPerformanceProfile = {
  ...average,
  playerId: 5,
  rates: {
    ...average.rates,
    strikeout: average.rates.strikeout - 0.06,
    walk: average.rates.walk + 0.02,
    "home-run":
      average.rates["home-run"] + 0.01,
    single: average.rates.single + 0.03,
  },
};

const strongPitchingRating =
  evaluateBaselineTalent(strongPitcher, "pitcher");

const weakPitchingRating =
  evaluateBaselineTalent(weakPitcher, "pitcher");

assert.ok(strongPitchingRating.talent > 50);

pass("Strong pitcher receives higher talent");

assert.ok(weakPitchingRating.talent < 50);

pass("Weak pitcher receives lower talent");

assert.ok(
  evaluateBaselineTalent(
    strongHitter, "pitcher"
  ).talent < 50
);

pass("Hitter and pitcher production interpreted separately");

assert.equal(clampTalentRating(100), 80);
assert.equal(clampTalentRating(-10), 20);
assert.equal(clampTalentRating(52.36), 52.4);

pass("Talent ratings bounded to 20-80 scale");

assert.equal(
  evaluateBaselineTalent(
    average, "hitter"
  ).source,
  "observed"
);

assert.equal(
  evaluateBaselineTalent(
    {
      ...average,
      source: "regressed",
    },
    "hitter"
  ).source,
  "projected"
);

assert.equal(
  evaluateBaselineTalent(
    {
      ...average,
      source: "league-average",
      sampleSize: 0,
    },
    "hitter"
  ).source,
  "simulated"
);

pass("Rating source provenance preserved");

assert.equal(
  strongRating.sampleSize,
  strongHitter.sampleSize
);

assert.equal(
  strongRating.playerId,
  strongHitter.playerId
);

pass("Player identity and sample size preserved");

assert.throws(() =>
  evaluateBaselineTalent(
    {
      ...average,
      playerId: -1,
    },
    "hitter"
  )
);

assert.throws(() =>
  evaluateBaselineTalent(
    {
      ...average,
      sampleSize: -1,
    },
    "pitcher"
  )
);

pass("Invalid player and sample identifiers rejected");

assert.throws(() =>
  evaluateBaselineTalent(
    {
      ...average,
      rates: {
        ...average.rates,
        walk: -0.5,
      },
    },
    "hitter"
  )
);

assert.throws(() =>
  clampTalentRating(NaN)
);

pass("Invalid performance inputs rejected");

const original = structuredClone(strongHitter);

assert.deepEqual(
  evaluateBaselineTalent(strongHitter, "hitter"),
  strongRating
);

assert.deepEqual(strongHitter, original);

pass("Talent evaluation reproducible and nonmutating");

console.log("Average hitter:", averageHitter.talent);
console.log("Strong hitter:", strongRating.talent);
console.log("Weak hitter:", weakRating.talent);
console.log("Average pitcher:", averagePitcher.talent);
console.log("Strong pitcher:", strongPitchingRating.talent);
console.log("Weak pitcher:", weakPitchingRating.talent);

console.log("ALL 13 BASELINE TALENT CHECKS PASSED");
