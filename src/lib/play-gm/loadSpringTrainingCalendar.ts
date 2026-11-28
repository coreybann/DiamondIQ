type ScheduleDate = {
  date: string;
  games?: unknown[];
};

export async function loadSpringTrainingCalendar(
  season: number
): Promise<{ firstDate: string; lastDate: string }> {
  if (!Number.isInteger(season) || season < 1900 || season > 2100) {
    throw new Error("Invalid spring training season.");
  }

  const params = new URLSearchParams({
    sportId: "1",
    season: String(season),
    gameTypes: "S",
  });

  const response = await fetch(
    `https://statsapi.mlb.com/api/v1/schedule?${params}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Unable to load MLB spring training schedule.");
  }

  const data: { dates?: ScheduleDate[] } = await response.json();

  if (!Array.isArray(data.dates)) {
    throw new Error("Invalid MLB spring training schedule response.");
  }

  const dates = data.dates
    .filter((entry) => (entry.games?.length ?? 0) > 0)
    .map((entry) => entry.date)
    .sort();

  if (dates.length === 0) {
    throw new Error(
      `No spring training schedule available for ${season}.`
    );
  }

  return {
    firstDate: dates[0],
    lastDate: dates[dates.length - 1],
  };
}
