import type {
  GMArchivedAwardsSeason,
  GMAwardsSeasonState,
  GMAwardsHistory,
  GMAwardResult,
  GMAllStarSelection,
} from "./awardsTypes";

import type {
  GMPlayerCareerHistory,
  GMCareerMilestone,
} from "./playerCareerHistoryTypes";

export function archiveSeasonAwards(
  history: GMAwardsHistory | undefined,
  state: GMAwardsSeasonState,
  archivedDate: string
): GMAwardsHistory {
  const date = new Date(archivedDate);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== archivedDate
  ) {
    throw new Error("Invalid awards archive date.");
  }

  if (
    state.modelVersion !== 1 ||
    state.status !== "completed" ||
    !Number.isSafeInteger(state.season) ||
    state.season <= 0 ||
    state.allStar.season !== state.season ||
    archivedDate < state.initializedDate
  ) {
    throw new Error("Awards season is not ready for archival.");
  }

  if (
    history &&
    history.modelVersion !== 1
  ) {
    throw new Error("Unsupported awards history version.");
  }

  const awardIds = new Set<string>();

  for (const award of state.results) {
    if (
      award.season !== state.season ||
      award.announcedDate > archivedDate ||
      awardIds.has(award.id)
    ) {
      throw new Error("Invalid season award record.");
    }

    awardIds.add(award.id);
  }

  if (
    state.leagueLeaders.some(
      row => row.season !== state.season
    )
  ) {
    throw new Error("Invalid statistical leader season.");
  }

  if (
    state.allStar.status === "completed" &&
    !state.allStar.result
  ) {
    throw new Error("Completed All-Star Game lacks result.");
  }

  if (
    state.allStar.result &&
    (
      state.allStar.status !== "completed" ||
      state.allStar.result.season !== state.season ||
      state.allStar.result.date > archivedDate
    )
  ) {
    throw new Error("Invalid All-Star Game archive.");
  }

  if (
    state.allStar.selections.some(
      row => row.selectionDate > archivedDate
    )
  ) {
    throw new Error("Invalid All-Star selection date.");
  }

  const updated: GMAwardsHistory =
    history
      ? structuredClone(history)
      : {
          modelVersion: 1,
          seasons: [],
        };

  const archive: GMArchivedAwardsSeason = {
    season: state.season,
    archivedDate,
    results: structuredClone(state.results),
    leagueLeaders: structuredClone(
      state.leagueLeaders
    ),
    allStar: structuredClone(state.allStar),
  };

  const existing = updated.seasons.find(
    row => row.season === state.season
  );

  if (existing) {
    const comparable = {
      ...archive,
      archivedDate: existing.archivedDate,
    };

    if (
      JSON.stringify(existing) !==
      JSON.stringify(comparable)
    ) {
      throw new Error(
        "Archived awards season cannot be overwritten."
      );
    }

    return updated;
  }

  updated.seasons.push(archive);

  updated.seasons.sort(
    (a, b) => a.season - b.season
  );

  return updated;
}

export type GMPlayerAwardHistory = {
  awards: GMAwardResult[];
  allStarSelections: {
    season: number;
    selection: GMAllStarSelection;
  }[];
  allStarMVPSeasons: number[];
};

export function getPlayerAwardHistory(
  history: GMAwardsHistory | undefined,
  playerId: number
): GMPlayerAwardHistory {
  if (
    !Number.isSafeInteger(playerId) ||
    playerId <= 0
  ) {
    throw new Error("Invalid player identifier.");
  }

  const result: GMPlayerAwardHistory = {
    awards: [],
    allStarSelections: [],
    allStarMVPSeasons: [],
  };

  for (const season of history?.seasons ?? []) {
    result.awards.push(
      ...season.results.filter(
        award => award.winnerPlayerId === playerId
      )
    );

    const selection = season.allStar.selections.find(
      row => row.playerId === playerId
    );

    if (selection) {
      result.allStarSelections.push({
        season: season.season,
        selection,
      });
    }

    if (
      season.allStar.result?.mvpPlayerId === playerId
    ) {
      result.allStarMVPSeasons.push(
        season.season
      );
    }
  }

  result.awards.sort(
    (a, b) =>
      a.season - b.season ||
      a.id.localeCompare(b.id)
  );

  result.allStarSelections.sort(
    (a, b) => a.season - b.season
  );

  result.allStarMVPSeasons.sort(
    (a, b) => a - b
  );

  return structuredClone(result);
}

const awardLabels: Record<string, string> = {
  "mvp": "Most Valuable Player",
  "cy-young": "Cy Young Award",
  "rookie-of-the-year": "Rookie of the Year",
  "silver-slugger": "Silver Slugger",
  "gold-glove": "Gold Glove",
};

export function recordCareerAwardAchievements(
  careerHistory: GMPlayerCareerHistory,
  awardsHistory: GMAwardsHistory
): GMPlayerCareerHistory {
  const updated = structuredClone(careerHistory);

  for (const career of updated.players) {
    const playerId = career.identity.playerId;

    const history = getPlayerAwardHistory(
      awardsHistory,
      playerId
    );

    const existingIds = new Set(
      career.milestones.map(row => row.id)
    );

    function add(milestone: GMCareerMilestone) {
      if (!existingIds.has(milestone.id)) {
        career.milestones.push(milestone);
        existingIds.add(milestone.id);

        if (
          milestone.date > career.lastUpdatedDate
        ) {
          career.lastUpdatedDate = milestone.date;
        }

        if (
          milestone.date > updated.lastUpdatedDate
        ) {
          updated.lastUpdatedDate = milestone.date;
        }
      }
    }

    for (const award of history.awards) {
      const position = award.position
        ? " (" + award.position + ")"
        : "";

      add({
        id: "career:award:" +
          playerId + ":" + award.id,
        date: award.announcedDate,
        season: award.season,
        category: "achievement",
        description:
          award.league + " " +
          awardLabels[award.awardType] +
          position,
        value: null,
      });
    }

    for (const entry of history.allStarSelections) {
      add({
        id: "career:all-star:" +
          playerId + ":" + entry.season,
        date: entry.selection.selectionDate,
        season: entry.season,
        category: "achievement",
        description:
          entry.selection.league +
          " All-Star selection",
        value: null,
      });
    }

    for (const season of history.allStarMVPSeasons) {
      const game = awardsHistory.seasons.find(
        row => row.season === season
      )?.allStar.result;

      if (game) {
        add({
          id: "career:all-star-mvp:" +
            playerId + ":" + season,
          date: game.date,
          season,
          category: "achievement",
          description: "All-Star Game MVP",
          value: null,
        });
      }
    }

    career.milestones.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.id.localeCompare(b.id)
    );
  }

  return updated;
}
