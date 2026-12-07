import assert from "node:assert/strict";

import {
  MLB_AMATEUR_DRAFT_RULES,
  evaluateDraftEligibility,
  getStandardDraftPickCount,
} from "../../src/lib/play-gm/amateurDraftRules";

import type {
  GMDraftEligibilityInput,
} from "../../src/lib/play-gm/amateurDraftRules";

let checks = 0;

function pass(label: string) {
  checks++;
  console.log(label + ": PASS");
}

const base: GMDraftEligibilityInput = {
  draftSeason: 2027,
  age: 18,
  background: "high-school",
  residenceCountry: "US",
  highSchoolGraduated: true,
  enrolledInFourYearCollege: false,
  completedCollegeYears: 0,
  turns21Within45DaysOfDraft: false,
  previouslySignedProfessionalContract: false,
};

assert.equal(
  MLB_AMATEUR_DRAFT_RULES.standardRounds,
  20
);

assert.equal(
  getStandardDraftPickCount(),
  600
);

pass("Modern standard draft structure");

assert.equal(
  MLB_AMATEUR_DRAFT_RULES.lotterySelections,
  6
);

pass("Six draft lottery selections configured");

assert.equal(
  evaluateDraftEligibility(base).eligible,
  true
);

pass("High school graduate eligible");

assert.equal(
  evaluateDraftEligibility({
    ...base,
    highSchoolGraduated: false,
  }).eligible,
  false
);

pass("Non-graduated high school player rejected");

assert.equal(
  evaluateDraftEligibility({
    ...base,
    enrolledInFourYearCollege: true,
  }).eligible,
  false
);

pass("Four-year college enrollment restrictions enforced");

assert.equal(
  evaluateDraftEligibility({
    ...base,
    background: "junior-college",
    age: 19,
    completedCollegeYears: 1,
  }).eligible,
  true
);

pass("Junior college freshman eligible");

const college: GMDraftEligibilityInput = {
  ...base,
  background: "four-year-college",
  enrolledInFourYearCollege: true,
  age: 19,
  completedCollegeYears: 1,
};

assert.equal(
  evaluateDraftEligibility(college).eligible,
  false
);

pass("Underage four-year college freshman rejected");

assert.equal(
  evaluateDraftEligibility({
    ...college,
    age: 20,
    completedCollegeYears: 2,
  }).eligible,
  false
);

pass("Ineligible four-year college sophomore rejected");

assert.equal(
  evaluateDraftEligibility({
    ...college,
    age: 20,
    completedCollegeYears: 3,
  }).eligible,
  true
);

pass("College junior eligible");

assert.equal(
  evaluateDraftEligibility({
    ...college,
    age: 21,
    completedCollegeYears: 2,
  }).eligible,
  true
);

pass("Age-eligible college sophomore accepted");

assert.equal(
  evaluateDraftEligibility({
    ...college,
    age: 20,
    completedCollegeYears: 2,
    turns21Within45DaysOfDraft: true,
  }).eligible,
  true
);

pass("College birthday eligibility exception supported");

assert.equal(
  evaluateDraftEligibility({
    ...base,
    residenceCountry: "Canada",
  }).eligible,
  true
);

assert.equal(
  evaluateDraftEligibility({
    ...base,
    residenceCountry: "Puerto Rico",
  }).eligible,
  true
);

pass("Canadian and Puerto Rican players eligible");

assert.equal(
  evaluateDraftEligibility({
    ...base,
    residenceCountry: "Dominican Republic",
  }).eligible,
  false
);

pass("International amateur pathway distinguished");

assert.equal(
  evaluateDraftEligibility({
    ...base,
    previouslySignedProfessionalContract: true,
  }).eligible,
  false
);

pass("Previously signed professional player rejected");

assert.throws(() =>
  evaluateDraftEligibility({
    ...base,
    age: -1,
  })
);

assert.throws(() =>
  evaluateDraftEligibility({
    ...base,
    completedCollegeYears: -1,
  })
);

assert.throws(() =>
  evaluateDraftEligibility({
    ...base,
    residenceCountry: "",
  })
);

assert.throws(() =>
  evaluateDraftEligibility({
    ...base,
    draftSeason: 2021,
  })
);

pass("Invalid eligibility inputs rejected");

const original = structuredClone(base);

evaluateDraftEligibility(base);

assert.deepEqual(base, original);

pass("Original eligibility information preserved");

console.log(
  "Standard draft rounds:",
  MLB_AMATEUR_DRAFT_RULES.standardRounds
);

console.log(
  "Standard draft selections:",
  getStandardDraftPickCount()
);

console.log(
  `ALL ${checks} DRAFT ELIGIBILITY CHECKS PASSED`
);
