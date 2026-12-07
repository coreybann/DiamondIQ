import type { GMUniverse } from "./universeTypes";
import { loadHistoricalWaiverStandings } from "./loadHistoricalWaiverStandings";
import { evaluateWaiverTeamStanding } from "./evaluateWaiverTeamStanding";

export async function initializeHistoricalStandings(
  universe: GMUniverse,
  initialSeason: number
): Promise<GMUniverse> {
  if (
    !Number.isInteger(initialSeason) ||
    initialSeason < 2000 ||
    initialSeason > universe.season
  ) {
    throw new Error("Invalid initial franchise season.");
  }

  const teamIds = new Set(
    universe.teams.map(team => team.id)
  );

  if (
    universe.teams.length !== 30 ||
    teamIds.size !== 30
  ) {
    throw new Error(
      "Historical standings require 30 unique organizations."
    );
  }

  const existing = universe.teamStandings ?? [];

  const seen = new Set<string>();

  for (const standing of existing) {
    evaluateWaiverTeamStanding(standing);

    if (!teamIds.has(standing.teamId)) {
      throw new Error(
        "Unknown organization in franchise standings."
      );
    }

    const key =
      `${standing.season}:${standing.teamId}`;

    if (seen.has(key)) {
      throw new Error(
        "Duplicate franchise standings."
      );
    }

    seen.add(key);
  }

  const historicalSeasons = [
    initialSeason - 3,
    initialSeason - 2,
    initialSeason - 1,
  ];

  const additions = [];

  for (const season of historicalSeasons) {
    const saved = existing.filter(
      standing => standing.season === season
    );

    if (saved.length === 30) {
      if (
        saved.some(
          standing =>
            standing.wins + standing.losses === 0
        )
      ) {
        throw new Error(
          `Invalid saved historical standings for ${season}.`
        );
      }

      continue;
    }

    if (saved.length > 0) {
      throw new Error(
        `Incomplete saved historical standings for ${season}.`
      );
    }

    const loaded =
      await loadHistoricalWaiverStandings(season);

    if (
      loaded.length !== 30 ||
      loaded.some(
        standing => !teamIds.has(standing.teamId)
      )
    ) {
      throw new Error(
        `Historical standings organization mismatch for ${season}.`
      );
    }

    additions.push(...loaded);
  }

  if (additions.length === 0) {
    return universe;
  }

  return {
    ...universe,
    teamStandings: [
      ...existing,
      ...additions,
    ].sort(
      (a, b) =>
        a.season - b.season ||
        a.teamId - b.teamId
    ),
  };
}
