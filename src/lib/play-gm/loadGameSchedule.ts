import type {
  GMScheduledGame,
  GMGameType,
} from "./gameSimulationTypes";

type MLBScheduleGame = {
  gamePk: number;
  gameType: string;
  officialDate: string;
  gameNumber?: number;
  scheduledInnings?: number;
  teams: {
    home: { team: { id: number } };
    away: { team: { id: number } };
  };
};

type MLBScheduleResponse = {
  dates?: {
    date: string;
    games: MLBScheduleGame[];
  }[];
};

export async function loadGameSchedule(
  season: number,
  teamIds: readonly number[]
): Promise<GMScheduledGame[]> {
  if (
    !Number.isInteger(season) ||
    season < 1900 ||
    season > 2200
  ) {
    throw new Error("Invalid schedule season.");
  }

  const validTeams = new Set(teamIds);

  if (validTeams.size !== 30 || teamIds.length !== 30) {
    throw new Error("Schedule requires 30 unique MLB teams.");
  }

  const url = new URL(
    "https://statsapi.mlb.com/api/v1/schedule"
  );

  url.searchParams.set("sportId", "1");
  url.searchParams.set("season", String(season));
  url.searchParams.set("gameTypes", "S,R");
  url.searchParams.set("startDate", season + "-01-01");
  url.searchParams.set("endDate", season + "-12-31");

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error(
      "MLB schedule request failed: " + response.status
    );
  }

  const data: MLBScheduleResponse = await response.json();

  if (!Array.isArray(data.dates)) {
    throw new Error("Invalid MLB schedule response.");
  }

  const games: GMScheduledGame[] = [];
  const seen = new Set<string>();

  for (const day of data.dates) {
    for (const game of day.games) {
      const homeTeamId = game.teams.home.team.id;
      const awayTeamId = game.teams.away.team.id;

      if (
        !validTeams.has(homeTeamId) ||
        !validTeams.has(awayTeamId) ||
        homeTeamId === awayTeamId
      ) {
        continue;
      }

      const gameType: GMGameType | null =
        game.gameType === "S"
          ? "spring-training"
          : game.gameType === "R"
            ? "regular-season"
            : null;

      if (!gameType) continue;

      const id = "mlb-" + game.gamePk;

      if (seen.has(id)) continue;

      const date = game.officialDate;

      if (
        !date ||
        !Number.isFinite(Date.parse(date)) ||
        Number(date.slice(0, 4)) !== season
      ) {
        throw new Error("Invalid scheduled game date.");
      }

      seen.add(id);

      games.push({
        id,
        season,
        date,
        gameType,
        homeTeamId,
        awayTeamId,
        status: "scheduled",
        gameNumber: game.gameNumber ?? 1,
        scheduledInnings: game.scheduledInnings ?? 9,
        source: "mlb-schedule",
        result: null,
      });
    }
  }

  if (!games.some(game => game.gameType === "regular-season")) {
    throw new Error(
      "No regular-season schedule available for " + season
    );
  }

  return games.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.gameNumber - b.gameNumber ||
      a.id.localeCompare(b.id)
  );
}
