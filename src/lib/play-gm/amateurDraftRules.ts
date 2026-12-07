import type {
  GMAmateurBackground,
} from "./amateurDraftTypes";

export const MLB_AMATEUR_DRAFT_RULES = Object.freeze({
  standardRounds: 20,
  organizations: 30,
  lotterySelections: 6,
  fourYearCollegeAgeThreshold: 21,
  fourYearCollegeMinimumYears: 3,
});

export type GMDraftEligibilityInput = {
  draftSeason: number;
  age: number;
  background: GMAmateurBackground;
  residenceCountry: string;
  highSchoolGraduated: boolean;
  enrolledInFourYearCollege: boolean;
  completedCollegeYears: number;
  turns21Within45DaysOfDraft: boolean;
  previouslySignedProfessionalContract: boolean;
};

export type GMDraftEligibilityResult = {
  eligible: boolean;
  reason: string;
};

export function evaluateDraftEligibility(
  player: GMDraftEligibilityInput
): GMDraftEligibilityResult {
  if (
    !Number.isSafeInteger(player.draftSeason) ||
    player.draftSeason < 2022
  ) {
    throw new Error("Unsupported modern draft season.");
  }

  if (
    !Number.isSafeInteger(player.age) ||
    player.age <= 0
  ) {
    throw new Error("Invalid amateur player age.");
  }

  if (
    !Number.isSafeInteger(
      player.completedCollegeYears
    ) ||
    player.completedCollegeYears < 0
  ) {
    throw new Error("Invalid college experience.");
  }

  if (
    ![
      "high-school",
      "junior-college",
      "four-year-college",
    ].includes(player.background)
  ) {
    throw new Error("Invalid amateur background.");
  }

  const country =
    player.residenceCountry.trim().toUpperCase();

  if (!country) {
    throw new Error("Missing player residence.");
  }

  if (player.previouslySignedProfessionalContract) {
    return {
      eligible: false,
      reason: "Previously signed professional contract.",
    };
  }

  const draftTerritories = [
    "US",
    "USA",
    "UNITED STATES",
    "CANADA",
    "CA",
    "PUERTO RICO",
    "PR",
    "GUAM",
    "GU",
    "US VIRGIN ISLANDS",
    "U.S. VIRGIN ISLANDS",
    "VI",
    "AMERICAN SAMOA",
    "AS",
    "NORTHERN MARIANA ISLANDS",
    "MP",
  ];

  if (!draftTerritories.includes(country)) {
    return {
      eligible: false,
      reason: "Residence outside modeled draft territories.",
    };
  }

  if (!player.highSchoolGraduated) {
    return {
      eligible: false,
      reason: "High school graduation required.",
    };
  }

  if (player.background === "high-school") {
    return player.enrolledInFourYearCollege
      ? {
          eligible: false,
          reason: "Four-year college eligibility rules apply.",
        }
      : {
          eligible: true,
          reason: "Eligible high school graduate.",
        };
  }

  if (player.background === "junior-college") {
    return player.enrolledInFourYearCollege
      ? {
          eligible: false,
          reason: "Four-year college eligibility rules apply.",
        }
      : {
          eligible: true,
          reason: "Eligible junior college player.",
        };
  }

  if (
    player.completedCollegeYears >=
      MLB_AMATEUR_DRAFT_RULES.fourYearCollegeMinimumYears ||
    player.age >=
      MLB_AMATEUR_DRAFT_RULES.fourYearCollegeAgeThreshold ||
    (
      player.age === 20 &&
      player.turns21Within45DaysOfDraft
    )
  ) {
    return {
      eligible: true,
      reason: "Four-year college eligibility requirement met.",
    };
  }

  return {
    eligible: false,
    reason: "Four-year college eligibility requirement not met.",
  };
}

export function getStandardDraftPickCount(): number {
  return (
    MLB_AMATEUR_DRAFT_RULES.standardRounds *
    MLB_AMATEUR_DRAFT_RULES.organizations
  );
}
