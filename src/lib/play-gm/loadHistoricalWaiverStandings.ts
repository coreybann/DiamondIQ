import type {
  GMWaiverTeamStanding,
} from "./waiverPriorityTypes";

import {
  evaluateWaiverTeamStanding,
} from "./evaluateWaiverTeamStanding";

type MLBStandingRecord = {
  team: {
    id: number;
  };
  wins: number;
  losses: number;
};

type MLBStandingsResponse = {
  records?: {
    teamRecords?: MLBStandingRecord[];
  }[];
};

export async function loadHistoricalWaiverStandings(
  season: number
): Promise<GMWaiverTeamStanding[]> {
  if (
    !Number.isInteger(season) ||
    season < 1998 ||
    season > 9999
  ) {
    throw new Error("Invalid historical standings season.");
  }

  const params = new URLSearchParams({
    leagueId: "103,104",
    season: String(season),
    standingsTypes: "regularSeason",
  });

  const response = await fetch(
    `https://statsapi.mlb.com/api/v1/standings?${params}`
  );

  if (!response.ok) {
    throw new Error(
      `MLB standings request failed: ${response.status}.`
    );
  }

  const data: MLBStandingsResponse =
    await response.json();

  const standings: GMWaiverTeamStanding[] = [];
  const seenTeamIds = new Set<number>();

  for (const division of data.records ?? []) {
    for (const record of division.teamRecords ?? []) {
      const standing: GMWaiverTeamStanding = {
        teamId: record.team.id,
        season,
        wins: record.wins,
        losses: record.losses,
      };

      const evaluated =
        evaluateWaiverTeamStanding(standing);

      if (!evaluated.hasPlayedGames) {
        throw new Error(
          `Missing played games for organization ${standing.teamId}.`
        );
      }

      if (seenTeamIds.has(standing.teamId)) {
        throw new Error(
          "Duplicate organization in MLB standings response."
        );
      }

      seenTeamIds.add(standing.teamId);
      standings.push(standing);
    }
  }

  if (standings.length !== 30) {
    throw new Error(
      `Expected 30 MLB organizations, received ${standings.length}.`
    );
  }

  return standings.sort(
    (a, b) => a.teamId - b.teamId
  );
}
