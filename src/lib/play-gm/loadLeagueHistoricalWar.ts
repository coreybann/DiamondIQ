export function parseLeagueHistoricalWar(
  csv: string,
  season: number = 2027
): Map<number, number> {
  if (season !== 2027) {
    throw new Error(
      "League historical WAR is only available for 2027."
    );
  }

  const rows = csv.trim().split(/\r?\n/);

  const header = rows[0]
    .replace(/^\uFEFF/, "")
    .split(",")
    .map(value => value.trim());

  const idIndex = header.indexOf("mlb_player_id");
  const seasonIndex = header.indexOf("season");
  const warIndex = header.indexOf("total_fwar");

  if (
    idIndex < 0 ||
    seasonIndex < 0 ||
    warIndex < 0
  ) {
    throw new Error("Invalid league historical WAR columns.");
  }

  const historicalWar = new Map<number, number>();
  const playerSeasons = new Set<string>();

  for (const row of rows.slice(1)) {
    if (!row.trim()) continue;

    const values = (
      row.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g) ?? []
    ).map(value =>
      value
        .replace(/,$/, "")
        .replace(/^"|"$/g, "")
        .replace(/""/g, '"')
        .trim()
    );

    const rowSeason = Number(values[seasonIndex]);

    if (
      rowSeason !== season - 1 &&
      rowSeason !== season - 2
    ) {
      continue;
    }

    const playerId = Number(values[idIndex]);
    const rawWar = values[warIndex];

    if (
      !Number.isSafeInteger(playerId) ||
      playerId <= 0 ||
      rawWar === undefined ||
      rawWar === ""
    ) {
      continue;
    }

    const war = Number(rawWar);

    if (!Number.isFinite(war)) continue;

    const key = `${playerId}:${rowSeason}`;

    if (playerSeasons.has(key)) {
      throw new Error(
        `Duplicate historical WAR player-season: ${key}.`
      );
    }

    playerSeasons.add(key);

    historicalWar.set(
      playerId,
      (historicalWar.get(playerId) ?? 0) + war
    );
  }

  for (const [playerId, war] of historicalWar) {
    historicalWar.set(
      playerId,
      Number(war.toFixed(3))
    );
  }

  return historicalWar;
}

export async function loadLeagueHistoricalWar(
  season: number = 2027
): Promise<Map<number, number>> {
  if (season !== 2027) {
    throw new Error(
      "League historical WAR is only available for 2027."
    );
  }

  const response = await fetch(
    "/data/player-fwar-2024-2026-with-mlbamid.csv"
  );

  if (!response.ok) {
    throw new Error(
      "Unable to load league historical WAR data."
    );
  }

  return parseLeagueHistoricalWar(
    await response.text(),
    season
  );
}
