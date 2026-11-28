export type PostseasonStatus =
  | { status: "completed"; endDate: string }
  | { status: "in-progress" }
  | { status: "unknown" };

type WorldSeriesGame = {
  gameType: string;
  officialDate: string;
  status?: { abstractGameState?: string };
  teams: {
    away: { team: { id: number }; isWinner?: boolean };
    home: { team: { id: number }; isWinner?: boolean };
  };
};

export async function loadPostseasonStatus(
  season: number,
  referenceDate: string
): Promise<PostseasonStatus> {
  if (!Number.isInteger(season) || season < 1900 || season > 2100) {
    throw new Error("Invalid postseason season.");
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(referenceDate) ||
    Number.isNaN(Date.parse(referenceDate)) ||
    new Date(referenceDate).toISOString().slice(0, 10) !== referenceDate
  ) {
    throw new Error("Invalid postseason reference date.");
  }

  const todayUTC = new Date().toISOString().slice(0, 10);

  if (referenceDate > todayUTC) {
    throw new Error(
      "Postseason reference date cannot be in the future."
    );
  }

  const params = new URLSearchParams({
    sportId: "1",
    gameTypes: "F,D,L,W",
    startDate: `${season}-09-01`,
    endDate: `${season}-11-15`,
  });

  const response = await fetch(
    `https://statsapi.mlb.com/api/v1/schedule?${params}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Unable to load World Series schedule.");
  }

  const data: { dates?: { games?: WorldSeriesGame[] }[] } =
    await response.json();

  if (!Array.isArray(data.dates)) {
    return { status: "unknown" };
  }

  const games = data.dates
    .flatMap((day) => day.games ?? [])
    .filter((game) => game.officialDate <= referenceDate)
    .sort((a, b) => a.officialDate.localeCompare(b.officialDate));

  if (games.length === 0) {
    return { status: "unknown" };
  }

  const wins = new Map<number, number>();

  for (const game of games) {
    if (game.gameType !== "W") continue;
    if (game.status?.abstractGameState !== "Final") continue;

    const winner = game.teams.away.isWinner
      ? game.teams.away.team.id
      : game.teams.home.isWinner
        ? game.teams.home.team.id
        : null;

    if (winner === null) continue;

    const total = (wins.get(winner) ?? 0) + 1;
    wins.set(winner, total);

    if (total === 4) {
      return {
        status: "completed",
        endDate: game.officialDate,
      };
    }
  }

  const hasFinalGame = games.some(
    (game) => game.status?.abstractGameState === "Final"
  );

  if (!hasFinalGame) {
    return { status: "unknown" };
  }

  return { status: "in-progress" };
}
