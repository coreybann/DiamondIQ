import assert from "node:assert/strict";

import {
  adjustPerformanceForDevelopment,
} from "../../src/lib/play-gm/adjustPerformanceForDevelopment";

import {
  evaluateBaselineTalent,
} from "../../src/lib/play-gm/evaluateBaselineTalent";

import {
  LEAGUE_AVERAGE_RATES,
  validateOutcomeRates,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

import type {
  GMPerformanceProfile,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

import type {
  GMPlayerDevelopmentRecord,
} from "../../src/lib/play-gm/playerDevelopmentTypes";

function pass(message: string) {
  console.log(message + ": PASS");
}

const profile: GMPerformanceProfile = {
  playerId: 1,
  sampleSize: 600,
  source: "observed",
  rates: { ...LEAGUE_AVERAGE_RATES },
};

const record: GMPlayerDevelopmentRecord = {
  playerId: 1,
  role: "hitter",
  stage: "developing",
  baselineTalent: 50,
  currentTalent: 50,
  potentialTalent: 70,
  ratingSource: "observed",
  initializedSeason: 2027,
  lastProcessedDate: null,
  careerPeakTalent: 50,
};

const originalProfile = structuredClone(profile);
const originalRecord = structuredClone(record);

assert.equal(
  adjustPerformanceForDevelopment(profile, record),
  profile
);

pass("Unchanged talent preserves original performance");

const improvedHitter =
  adjustPerformanceForDevelopment(
    profile,
    { ...record, currentTalent: 60 }
  );

assert.ok(
  improvedHitter.rates["home-run"] >
  profile.rates["home-run"]
);

assert.ok(
  improvedHitter.rates.walk >
  profile.rates.walk
);

assert.ok(
  improvedHitter.rates.strikeout <
  profile.rates.strikeout
);

pass("Improved hitter talent strengthens batting outcomes");

const decliningHitter =
  adjustPerformanceForDevelopment(
    profile,
    { ...record, currentTalent: 40 }
  );

assert.ok(
  decliningHitter.rates["home-run"] <
  profile.rates["home-run"]
);

assert.ok(
  decliningHitter.rates.strikeout >
  profile.rates.strikeout
);

pass("Declining hitter talent weakens batting outcomes");

const pitcherRecord = {
  ...record,
  role: "pitcher" as const,
};

const improvedPitcher =
  adjustPerformanceForDevelopment(
    profile,
    {
      ...pitcherRecord,
      currentTalent: 60,
    }
  );

assert.ok(
  improvedPitcher.rates.strikeout >
  profile.rates.strikeout
);

assert.ok(
  improvedPitcher.rates.walk <
  profile.rates.walk
);

assert.ok(
  improvedPitcher.rates["home-run"] <
  profile.rates["home-run"]
);

pass("Improved pitcher talent strengthens run prevention");

const decliningPitcher =
  adjustPerformanceForDevelopment(
    profile,
    {
      ...pitcherRecord,
      currentTalent: 40,
    }
  );

assert.ok(
  decliningPitcher.rates.strikeout <
  profile.rates.strikeout
);

assert.ok(
  decliningPitcher.rates["home-run"] >
  profile.rates["home-run"]
);

pass("Declining pitcher talent weakens run prevention");

const smallImprovement =
  adjustPerformanceForDevelopment(
    profile,
    { ...record, currentTalent: 51 }
  );

assert.ok(
  smallImprovement.rates["home-run"] >
  profile.rates["home-run"]
);

assert.ok(
  smallImprovement.rates["home-run"] <
  improvedHitter.rates["home-run"]
);

pass("Performance adjustments scale with talent changes");

const fallback: GMPerformanceProfile = {
  ...profile,
  sampleSize: 0,
  source: "league-average",
};

const prospect =
  adjustPerformanceForDevelopment(
    fallback,
    {
      ...record,
      baselineTalent: 35,
      currentTalent: 35,
      ratingSource: "projected",
    }
  );

assert.ok(
  prospect.rates["home-run"] <
  fallback.rates["home-run"]
);

pass("Below-average prospects avoid league-average fallback talent");

const advancedProspect =
  adjustPerformanceForDevelopment(
    fallback,
    {
      ...record,
      baselineTalent: 35,
      currentTalent: 55,
      ratingSource: "projected",
    }
  );

assert.ok(
  advancedProspect.rates["home-run"] >
  fallback.rates["home-run"]
);

pass("Developed prospects can outperform league-average fallback");

assert.equal(
  adjustPerformanceForDevelopment(
    profile,
    { ...record, currentTalent: null }
  ),
  profile
);

assert.equal(
  adjustPerformanceForDevelopment(
    profile,
    { ...record, baselineTalent: null }
  ),
  profile
);

pass("Unknown talent preserves existing performance evidence");

let combinations = 0;

for (const role of ["hitter", "pitcher"] as const) {
  for (let baseline = 20; baseline <= 80; baseline += 5) {
    for (let current = 20; current <= 80; current += 5) {
      const adjusted =
        adjustPerformanceForDevelopment(
          profile,
          {
            ...record,
            role,
            baselineTalent: baseline,
            currentTalent: current,
            potentialTalent: 80,
          }
        );

      validateOutcomeRates(adjusted.rates);

      assert.ok(
        Object.values(adjusted.rates).every(
          value =>
            Number.isFinite(value) &&
            value >= 0 &&
            value <= 1
        )
      );

      combinations++;
    }
  }
}

pass("All tested talent combinations produce valid probabilities");

assert.equal(
  improvedHitter.playerId,
  profile.playerId
);

assert.equal(
  improvedHitter.sampleSize,
  profile.sampleSize
);

assert.equal(
  improvedHitter.source,
  profile.source
);

pass("Performance profile metadata preserved");

assert.throws(() =>
  adjustPerformanceForDevelopment(
    profile,
    { ...record, playerId: -1 }
  )
);

assert.throws(() =>
  adjustPerformanceForDevelopment(
    profile,
    { ...record, currentTalent: 90 }
  )
);

assert.throws(() =>
  adjustPerformanceForDevelopment(
    profile,
    { ...record, baselineTalent: NaN }
  )
);

pass("Invalid development performance inputs rejected");

assert.deepEqual(
  adjustPerformanceForDevelopment(
    profile,
    { ...record, currentTalent: 60 }
  ),
  improvedHitter
);

pass("Performance adjustments are deterministic");

assert.deepEqual(profile, originalProfile);
assert.deepEqual(record, originalRecord);

pass("Original performance and development records preserved");

console.log("Valid talent combinations:", combinations);

console.log(
  "Baseline hitter production index:",
  evaluateBaselineTalent(profile, "hitter").productionIndex
);

console.log(
  "Improved hitter production index:",
  evaluateBaselineTalent(improvedHitter, "hitter").productionIndex
);

console.log(
  "Declining hitter production index:",
  evaluateBaselineTalent(decliningHitter, "hitter").productionIndex
);

console.log(
  "Baseline pitcher production index:",
  evaluateBaselineTalent(profile, "pitcher").productionIndex
);

console.log(
  "Improved pitcher production index:",
  evaluateBaselineTalent(improvedPitcher, "pitcher").productionIndex
);

console.log(
  "Declining pitcher production index:",
  evaluateBaselineTalent(decliningPitcher, "pitcher").productionIndex
);

console.log("ALL 14 DEVELOPMENT PERFORMANCE CHECKS PASSED");
