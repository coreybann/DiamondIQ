import type {
  GMPlayer,
  GMUniverse,
} from "./universeTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "./loadSimulationPerformanceProfiles";

import {
  initializePlayerDevelopment,
} from "./initializePlayerDevelopment";

import {
  evaluateBaselineTalent,
  clampTalentRating,
} from "./evaluateBaselineTalent";

export function evaluatePlayerPotential(
  player: GMPlayer,
  currentTalent: number
): number {
  if (
    !Number.isFinite(currentTalent) ||
    currentTalent < 20 ||
    currentTalent > 80
  ) {
    throw new Error("Invalid current talent.");
  }

  const age = player.age;

  if (
    age !== null &&
    (!Number.isFinite(age) || age <= 0)
  ) {
    throw new Error("Invalid player age.");
  }

  let growth = 0;

  if (age !== null) {
    if (age <= 20) growth = 15;
    else if (age <= 23) growth = 10;
    else if (age <= 26) growth = 5;
    else if (age <= 29) growth = 2;
  }

  const prospectGrade =
    player.prospectProjectionScore;

  const validProspectGrade =
    typeof prospectGrade === "number" &&
    Number.isFinite(prospectGrade) &&
    prospectGrade >= 20 &&
    prospectGrade <= 80;

  const projectedPotential =
    validProspectGrade &&
    age !== null &&
    age <= 26
      ? Math.max(
          currentTalent + growth,
          prospectGrade
        )
      : currentTalent + growth;

  return clampTalentRating(
    Math.max(currentTalent, projectedPotential)
  );
}

export function initializeDevelopmentTalent(
  universe: GMUniverse,
  profiles: GMLeaguePerformanceProfiles
): GMUniverse {
  const current =
    initializePlayerDevelopment(universe);

  const development = current.playerDevelopment!;

  const playerMap = new Map(
    current.players.map(
      player => [player.id, player]
    )
  );

  let changed = false;

  const records = development.records.map(
    record => {
      const player =
        playerMap.get(record.playerId);

      if (!player) return record;

      if (record.currentTalent !== null) {
        if (record.potentialTalent !== null) {
          return record;
        }

        changed = true;

        return {
          ...record,
          potentialTalent: evaluatePlayerPotential(
            player,
            record.currentTalent
          ),
        };
      }

      const profile =
        record.role === "pitcher"
          ? profiles.pitching.get(player.id)
          : profiles.hitting.get(player.id);

      if (
        profile &&
        profile.playerId !== player.id
      ) {
        throw new Error(
          "Development profile player mismatch."
        );
      }

      let talent: number;

      let source:
        | "observed"
        | "projected"
        | "simulated";

      if (
        profile &&
        profile.sampleSize > 0 &&
        profile.source !== "league-average"
      ) {
        const evaluation =
          evaluateBaselineTalent(
            profile,
            record.role
          );

        talent = evaluation.talent;
        source = evaluation.source;
      } else {
        const grade =
          player.prospectProjectionScore;

        if (
          typeof grade !== "number" ||
          !Number.isFinite(grade) ||
          grade < 20 ||
          grade > 80 ||
          player.age === null ||
          player.age > 26
        ) {
          return record;
        }

        const developmentGap =
          player.age <= 20 ? 18 :
          player.age <= 23 ? 12 : 6;

        talent = clampTalentRating(
          grade - developmentGap
        );

        source = "projected";
      }

      changed = true;

      return {
        ...record,
        baselineTalent: talent,
        lastProcessedDate: current.currentDate,
        currentTalent: talent,
        potentialTalent: evaluatePlayerPotential(
          player,
          talent
        ),
        careerPeakTalent: talent,
        ratingSource: source,
      };
    }
  );

  if (!changed) return current;

  return {
    ...current,
    playerDevelopment: {
      ...development,
      records,
    },
  };
}
