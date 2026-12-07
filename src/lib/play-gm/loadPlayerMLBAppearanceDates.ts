export async function loadPlayerMLBAppearanceDates(
  playerId: number,
  season: number
): Promise<string[]> {
  if (!Number.isSafeInteger(playerId) || playerId <= 0) {
    throw new Error("Invalid player ID.");
  }

  if (
    !Number.isSafeInteger(season) ||
    season < 1900 ||
    season > 2100
  ) {
    throw new Error("Invalid appearance season.");
  }

  const dates = new Set<string>();

  for (const group of ["hitting", "pitching"]) {
    const params = new URLSearchParams({
      stats: "gameLog",
      group,
      season: String(season),
      sportIds: "1",
      gameType: "R",
    });

    const response = await fetch(
      `https://statsapi.mlb.com/api/v1/people/${playerId}/stats?${params}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error(
        `Player game log request failed: ${response.status}`
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.stats)) {
      throw new Error("Invalid player game log.");
    }

    for (const block of data.stats) {
      for (const split of block.splits ?? []) {
        if (
          typeof split.date !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(split.date) ||
          !Number.isFinite(Date.parse(split.date)) ||
          new Date(split.date).toISOString().slice(0, 10)
            !== split.date ||
          Number(split.date.slice(0, 4)) !== season
        ) {
          throw new Error("Invalid MLB appearance date.");
        }

        dates.add(split.date);
      }
    }
  }

  return [...dates].sort();
}
