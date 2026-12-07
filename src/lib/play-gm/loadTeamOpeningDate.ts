import { getMLBTeamLeague } from "./getMLBTeamLeague";

export async function loadTeamOpeningDate(
  teamId: number,
  season: number
): Promise<string> {
  getMLBTeamLeague(teamId);

  if (
    !Number.isSafeInteger(season) ||
    season < 1900 ||
    season > 2100
  ) {
    throw new Error("Invalid opening date season.");
  }

  const params = new URLSearchParams({
    sportId: "1",
    teamId: String(teamId),
    season: String(season),
    gameTypes: "R",
  });

  const response = await fetch(
    `https://statsapi.mlb.com/api/v1/schedule?${params}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error(
      `Team schedule request failed: ${response.status}`
    );
  }

  const data = await response.json();

  const dates = (data.dates ?? [])
    .filter((entry: any) =>
      entry.games?.some(
        (game: any) =>
          game.status?.abstractGameState === "Final" &&
          game.status?.detailedState !== "Cancelled" &&
          (
            game.teams?.home?.team?.id === teamId ||
            game.teams?.away?.team?.id === teamId
          )
      )
    )
    .map((entry: any) => entry.date as string)
    .sort();

  if (!dates.length) {
    throw new Error(
      `Missing opening date for ${teamId} in ${season}.`
    );
  }

  return dates[0];
}
