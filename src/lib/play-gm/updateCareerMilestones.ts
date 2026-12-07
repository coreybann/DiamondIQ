import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMCareerMilestone,
} from "./playerCareerHistoryTypes";

import {
  initializePlayerCareerHistory,
} from "./initializePlayerCareerHistory";

import {
  calculatePlayerCareerStatistics,
} from "./calculatePlayerCareerStatistics";

export const CAREER_BATTING_MILESTONES = {
  hits: [100, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000],
  homeRuns: [50, 100, 200, 300, 400, 500, 600, 700, 800],
  runsBattedIn: [100, 500, 1000, 1500, 2000],
  runs: [100, 500, 1000, 1500, 2000],
  doubles: [100, 200, 300, 400, 500, 600],
} as const;

export const CAREER_PITCHING_MILESTONES = {
  strikeouts: [100, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000],
  outsRecorded: [1500, 3000, 4500, 6000, 7500, 9000, 12000],
} as const;

const battingLabels: Record<string, string> = {
  hits: "hits",
  homeRuns: "home runs",
  runsBattedIn: "RBIs",
  runs: "runs scored",
  doubles: "doubles",
};

export function updateCareerMilestones(
  universe: GMUniverse
): GMUniverse {
  const initialized =
    initializePlayerCareerHistory(universe);

  const updated = structuredClone(initialized);
  const history = updated.playerCareerHistory!;

  let changed = false;

  for (const career of history.players) {
    if (career.status === "retired") continue;

    const summary =
      calculatePlayerCareerStatistics(career);

    const existingIds = new Set(
      career.milestones.map(item => item.id)
    );

    if (
      existingIds.size !== career.milestones.length
    ) {
      throw new Error(
        "Duplicate career milestone ID."
      );
    }

    let playerChanged = false;

    function addMilestone(
      id: string,
      description: string,
      value: number
    ): void {
      if (existingIds.has(id)) return;

      const milestone: GMCareerMilestone = {
        id,
        date: updated.currentDate,
        season: updated.season,
        category: "statistical",
        description,
        value,
      };

      career.milestones.push(milestone);
      existingIds.add(id);
      playerChanged = true;
    }

    for (const [field, thresholds] of Object.entries(
      CAREER_BATTING_MILESTONES
    )) {
      const total =
        summary.regularSeasonBatting?.[field];

      if (total == null) continue;

      for (const threshold of thresholds) {
        if (total < threshold) continue;

        addMilestone(
          [
            "career",
            career.identity.playerId,
            "batting",
            field,
            threshold,
          ].join(":"),
          threshold.toLocaleString("en-US") +
            " recorded career " +
            battingLabels[field],
          threshold
        );
      }
    }

    for (const [field, thresholds] of Object.entries(
      CAREER_PITCHING_MILESTONES
    )) {
      const total =
        summary.regularSeasonPitching?.[field];

      if (total == null) continue;

      for (const threshold of thresholds) {
        if (total < threshold) continue;

        const value =
          field === "outsRecorded"
            ? threshold / 3
            : threshold;

        const label =
          field === "outsRecorded"
            ? "innings pitched"
            : "strikeouts";

        addMilestone(
          [
            "career",
            career.identity.playerId,
            "pitching",
            field,
            threshold,
          ].join(":"),
          value.toLocaleString("en-US") +
            " recorded career " + label,
          value
        );
      }
    }

    if (playerChanged) {
      career.milestones.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.id.localeCompare(b.id)
      );

      career.lastUpdatedDate =
        updated.currentDate;

      changed = true;
    }
  }

  if (!changed) return initialized;

  history.lastUpdatedDate = updated.currentDate;

  return updated;
}
