import assert from "node:assert/strict";

import {
  evaluateAwardEligibility,
  determineRookieEligibility,
  getStatisticalQualification,
  type GMAwardEligibilityInput,
} from "../../src/lib/play-gm/evaluateAwardEligibility";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const base: GMAwardEligibilityInput = {
  awardType: "mvp",
  position: "SS",
  teamGames: 162,
  gamesPlayed: 150,
  plateAppearances: 600,
  pitchingOuts: 0,
  defensiveInnings: 1200,
  defensiveDataAvailable: true,
  rookieEligibility: "eligible",
};

function eligible(
  changes: Partial<GMAwardEligibilityInput>
): boolean {
  return evaluateAwardEligibility({
    ...base,
    ...changes,
  }).eligible;
}

const qualification =
  getStatisticalQualification(162, 502, 486);

assert.equal(
  qualification.minimumPlateAppearances,
  503
);
pass("Full-season batting qualification calculated");

assert.equal(qualification.qualifiedHitter, false);
pass("Below-threshold hitter excluded");

assert.equal(
  getStatisticalQualification(162, 503, 486)
    .qualifiedHitter,
  true
);
pass("Qualified hitter recognized");

assert.equal(
  qualification.minimumPitchingOuts,
  486
);
pass("Full-season pitching qualification calculated");

assert.equal(qualification.qualifiedPitcher, true);
pass("Qualified pitcher recognized");

assert.equal(
  getStatisticalQualification(162, 503, 485)
    .qualifiedPitcher,
  false
);
pass("Below-threshold pitcher excluded");

assert.equal(
  getStatisticalQualification(80, 248, 240)
    .qualifiedHitter,
  true
);
pass("Midseason qualification scales with team games");

assert.equal(
  getStatisticalQualification(0, 0, 0)
    .qualifiedHitter,
  false
);
pass("Empty seasons do not produce qualified hitters");

assert.equal(
  determineRookieEligibility(130, 150, 45),
  "eligible"
);
pass("Rookie threshold boundaries supported");

assert.equal(
  determineRookieEligibility(131, 0, 0),
  "ineligible"
);
pass("Prior at-bat limit enforced");

assert.equal(
  determineRookieEligibility(0, 151, 0),
  "ineligible"
);
pass("Prior pitching limit enforced");

assert.equal(
  determineRookieEligibility(0, 0, 46),
  "ineligible"
);
pass("Prior active roster day limit enforced");

assert.equal(
  determineRookieEligibility(null, null, null),
  "unknown"
);
pass("Missing rookie history remains unknown");

assert.equal(
  determineRookieEligibility(200, null, null),
  "ineligible"
);
pass("Known exceeded limits override missing data");

assert.equal(eligible({}), true);
pass("Established hitter eligible for MVP");

assert.equal(
  eligible({
    position: "P",
    plateAppearances: 0,
    pitchingOuts: 540,
  }),
  true
);
pass("Pitchers eligible for MVP");

assert.equal(
  eligible({
    gamesPlayed: 0,
    plateAppearances: 0,
  }),
  false
);
pass("Players without appearances excluded");

assert.equal(
  eligible({
    awardType: "cy-young",
    position: "P",
    plateAppearances: 0,
    pitchingOuts: 180,
  }),
  true
);
pass("Relief pitchers eligible for Cy Young");

assert.equal(
  eligible({ awardType: "cy-young" }),
  false
);
pass("Non-pitching candidates excluded from Cy Young");

assert.equal(
  eligible({
    awardType: "rookie-of-the-year",
  }),
  true
);
pass("Verified rookie eligible for Rookie of the Year");

assert.equal(
  eligible({
    awardType: "rookie-of-the-year",
    rookieEligibility: "unknown",
  }),
  false
);
pass("Unknown rookie eligibility is not assumed");

assert.equal(
  eligible({
    awardType: "rookie-of-the-year",
    rookieEligibility: "ineligible",
  }),
  false
);
pass("Veterans excluded from rookie awards");

assert.equal(
  eligible({
    awardType: "silver-slugger",
    position: "DH",
  }),
  true
);
pass("Designated hitters eligible for Silver Slugger");

assert.equal(
  eligible({
    awardType: "silver-slugger",
    position: "P",
  }),
  false
);
pass("Pitcher position excluded from Silver Slugger");

assert.equal(
  eligible({ awardType: "gold-glove" }),
  true
);
pass("Qualified defensive player eligible");

assert.equal(
  eligible({
    awardType: "gold-glove",
    defensiveDataAvailable: false,
  }),
  false
);
pass("Missing defensive data prevents Gold Glove eligibility");

assert.equal(
  eligible({
    awardType: "gold-glove",
    defensiveInnings: null,
  }),
  false
);
pass("Unknown defensive innings remain unknown");

assert.equal(
  eligible({
    awardType: "gold-glove",
    position: "DH",
  }),
  false
);
pass("Designated hitters excluded from Gold Glove");

assert.throws(() =>
  getStatisticalQualification(162, -1, 0)
);
pass("Invalid statistical counts rejected");

assert.throws(() =>
  determineRookieEligibility(0, -1, 0)
);
pass("Invalid rookie history rejected");

assert.equal(passed, 30);

console.log();
console.log("AWARD ELIGIBILITY CHECKS: 30/30 PASS");
console.log("AWARD ELIGIBILITY: PASS");
