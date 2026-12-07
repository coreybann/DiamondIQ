import type {
  GMAwardType,
  GMAwardPosition,
} from "./awardsTypes";

export type GMRookieEligibility =
  | "eligible"
  | "ineligible"
  | "unknown";

export type GMAwardEligibilityInput = {
  awardType: GMAwardType;
  position: GMAwardPosition | null;
  teamGames: number;
  gamesPlayed: number;
  plateAppearances: number;
  pitchingOuts: number;
  defensiveInnings: number | null;
  defensiveDataAvailable: boolean;
  rookieEligibility: GMRookieEligibility;
};

export type GMAwardEligibilityResult = {
  eligible: boolean;
  reason: string;
};

export function getStatisticalQualification(
  teamGames: number,
  plateAppearances: number,
  pitchingOuts: number
) {
  for (const value of [
    teamGames,
    plateAppearances,
    pitchingOuts,
  ]) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error("Invalid qualification statistics.");
    }
  }

  const minimumPlateAppearances =
    Math.ceil(teamGames * 3.1);

  const minimumPitchingOuts =
    teamGames * 3;

  return {
    minimumPlateAppearances,
    minimumPitchingOuts,
    qualifiedHitter:
      teamGames > 0 &&
      plateAppearances >= minimumPlateAppearances,
    qualifiedPitcher:
      teamGames > 0 &&
      pitchingOuts >= minimumPitchingOuts,
  };
}

export function determineRookieEligibility(
  priorAtBats: number | null,
  priorPitchingOuts: number | null,
  priorActiveRosterDays: number | null
): GMRookieEligibility {
  const values = [
    priorAtBats,
    priorPitchingOuts,
    priorActiveRosterDays,
  ];

  for (const value of values) {
    if (
      value !== null &&
      (!Number.isSafeInteger(value) || value < 0)
    ) {
      throw new Error("Invalid rookie eligibility data.");
    }
  }

  if (
    (priorAtBats !== null && priorAtBats > 130) ||
    (priorPitchingOuts !== null && priorPitchingOuts > 150) ||
    (priorActiveRosterDays !== null && priorActiveRosterDays > 45)
  ) {
    return "ineligible";
  }

  if (values.some(value => value === null)) {
    return "unknown";
  }

  return "eligible";
}

export function evaluateAwardEligibility(
  input: GMAwardEligibilityInput
): GMAwardEligibilityResult {
  const qualification = getStatisticalQualification(
    input.teamGames,
    input.plateAppearances,
    input.pitchingOuts
  );

  if (
    !Number.isSafeInteger(input.gamesPlayed) ||
    input.gamesPlayed < 0 ||
    (
      input.defensiveInnings !== null &&
      (
        !Number.isFinite(input.defensiveInnings) ||
        input.defensiveInnings < 0
      )
    )
  ) {
    throw new Error("Invalid award participation data.");
  }

  const result = (
    eligible: boolean,
    reason: string
  ): GMAwardEligibilityResult => ({
    eligible,
    reason,
  });

  if (
    input.teamGames === 0 ||
    input.gamesPlayed === 0
  ) {
    return result(false, "No regular season participation.");
  }

  // Provisional simulation screening thresholds.
  // These are not official MLB award eligibility rules.

  const meaningfulHitting =
    input.plateAppearances >=
    Math.ceil(input.teamGames * 2);

  const meaningfulPitching =
    input.pitchingOuts >=
    Math.ceil(input.teamGames * 0.75);

  switch (input.awardType) {
    case "mvp":
      return result(
        meaningfulHitting || meaningfulPitching,
        "MVP participation screening."
      );

    case "cy-young":
      return result(
        meaningfulPitching,
        "Pitching participation screening."
      );

    case "rookie-of-the-year":
      if (input.rookieEligibility !== "eligible") {
        return result(
          false,
          input.rookieEligibility === "unknown"
            ? "Prior MLB rookie eligibility is unknown."
            : "MLB rookie eligibility exhausted."
        );
      }

      return result(
        input.plateAppearances >=
          Math.ceil(input.teamGames * 0.75) ||
        input.pitchingOuts >=
          Math.ceil(input.teamGames * 0.5),
        "Verified rookie participation screening."
      );

    case "silver-slugger":
      if (
        input.position === null ||
        input.position === "P"
      ) {
        return result(
          false,
          "Eligible offensive position required."
        );
      }

      return result(
        meaningfulHitting,
        "Offensive participation screening."
      );

    case "gold-glove":
      if (
        input.position === null ||
        input.position === "DH" ||
        input.position === "UTIL"
      ) {
        return result(
          false,
          "Eligible defensive position required."
        );
      }

      if (
        !input.defensiveDataAvailable ||
        input.defensiveInnings === null
      ) {
        return result(
          false,
          "Defensive performance data unavailable."
        );
      }

      return result(
        input.defensiveInnings >=
          input.teamGames *
          (input.position === "P" ? 0.5 : 4),
        "Defensive participation screening."
      );
  }
}
