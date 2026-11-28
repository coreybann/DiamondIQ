type FreeAgentRecord = {
  name: string;
  war2025_2026: number;
};

type FreeAgentData = {
  season: number;
  players: FreeAgentRecord[];
};

type FreeAgentIdData = {
  season: number;
  matched: Record<string, number>;
};

export async function loadFreeAgentHistoricalWar(
  season: number = 2027
): Promise<Map<number, number>> {
  if (season !== 2027) {
    throw new Error("Historical free-agent WAR is only available for 2027.");
  }

  const [playersResponse, idsResponse] = await Promise.all([
    fetch("/data/free-agents-2027.json"),
    fetch("/data/free-agent-mlb-ids-2027.json"),
  ]);

  if (!playersResponse.ok || !idsResponse.ok) {
    throw new Error("Unable to load free-agent historical WAR data.");
  }

  const playersData =
    (await playersResponse.json()) as FreeAgentData;

  const idsData =
    (await idsResponse.json()) as FreeAgentIdData;

  if (
    playersData.season !== season ||
    idsData.season !== season ||
    !Array.isArray(playersData.players) ||
    !idsData.matched ||
    typeof idsData.matched !== "object"
  ) {
    throw new Error("Invalid free-agent historical WAR data.");
  }

  const historicalWar = new Map<number, number>();

  for (const player of playersData.players) {
    const playerId = idsData.matched[player.name];

    if (
      !Number.isSafeInteger(playerId) ||
      playerId <= 0 ||
      !Number.isFinite(player.war2025_2026)
    ) {
      continue;
    }

    if (historicalWar.has(playerId)) {
      throw new Error(
        `Duplicate historical WAR mapping for player ${playerId}.`
      );
    }

    historicalWar.set(
      playerId,
      player.war2025_2026
    );
  }

  return historicalWar;
}
