type WarProjectionRow = {
  fangraphs_id: string | number;
  projected_total_fwar: number;
};

export type PlayerWarProjection = {
  playerId: number;
  projectedWar: number;
  season: 2027;
};

const PROJECTION_SEASON = 2027;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < line.length; i++) {
    const character = line[i];

    if (character === '"') {
      if (quoted && line[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      fields.push(field);
      field = "";
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new Error("Unclosed quoted CSV field.");
  }

  fields.push(field);
  return fields;
}

function parseId(value: unknown): number | null {
  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return null;
  }

  const text = String(value).trim();

  if (!/^[1-9]\d*$/.test(text)) {
    return null;
  }

  const id = Number(text);

  return Number.isSafeInteger(id) ? id : null;
}

export async function loadPlayerWarProjections(
  season: number = PROJECTION_SEASON
): Promise<Map<number, PlayerWarProjection>> {
  if (season !== PROJECTION_SEASON) {
    throw new Error(
      `WAR projections are unavailable for ${season}.`
    );
  }

  const [projectionResponse, mappingResponse] =
    await Promise.all([
      fetch("/data/trade-war-projections-2027.json"),
      fetch("/data/player-fwar-2024-2026-with-mlbamid.csv"),
    ]);

  if (!projectionResponse.ok || !mappingResponse.ok) {
    throw new Error("Unable to load Play GM WAR projections.");
  }

  const projections: unknown = await projectionResponse.json();
  const csvText = await mappingResponse.text();

  if (!Array.isArray(projections)) {
    throw new Error("Invalid WAR projection dataset.");
  }

  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);

  if (lines.length < 2) {
    throw new Error("Historical WAR mapping is empty.");
  }

  const headers = parseCsvLine(lines[0]);

  const fangraphsIndex = headers.indexOf("fangraphs_id");
  const mlbIndex = headers.indexOf("mlb_player_id");

  if (fangraphsIndex < 0 || mlbIndex < 0) {
    throw new Error("Missing required WAR mapping columns.");
  }

  const fangraphsToMlb = new Map<number, number>();

  for (const line of lines.slice(1)) {
    const fields = parseCsvLine(line);

    if (fields.length !== headers.length) {
      throw new Error("Malformed historical WAR CSV row.");
    }

    const fangraphsId = parseId(fields[fangraphsIndex]);
    const mlbId = parseId(fields[mlbIndex]);

    if (fangraphsId === null || mlbId === null) {
      continue;
    }

    const existing = fangraphsToMlb.get(fangraphsId);

    if (existing !== undefined && existing !== mlbId) {
      throw new Error(
        `Conflicting MLB IDs for FanGraphs ID ${fangraphsId}.`
      );
    }

    fangraphsToMlb.set(fangraphsId, mlbId);
  }

  const result = new Map<number, PlayerWarProjection>();

  for (const rawProjection of projections) {
    if (
      typeof rawProjection !== "object" ||
      rawProjection === null
    ) {
      throw new Error("Invalid WAR projection record.");
    }

    const projection = rawProjection as WarProjectionRow;
    const fangraphsId = parseId(projection.fangraphs_id);

    if (fangraphsId === null) {
      throw new Error("Invalid projection FanGraphs ID.");
    }

    const playerId = fangraphsToMlb.get(fangraphsId);

    if (playerId === undefined) {
      throw new Error(
        `Missing MLB ID for FanGraphs ID ${fangraphsId}.`
      );
    }

    const projectedWar = projection.projected_total_fwar;

    if (
      typeof projectedWar !== "number" ||
      !Number.isFinite(projectedWar)
    ) {
      throw new Error(
        `Invalid projected WAR for MLB player ${playerId}.`
      );
    }

    if (result.has(playerId)) {
      throw new Error(
        `Duplicate WAR projection for MLB player ${playerId}.`
      );
    }

    result.set(playerId, {
      playerId,
      projectedWar,
      season: PROJECTION_SEASON,
    });
  }

  return result;
}
