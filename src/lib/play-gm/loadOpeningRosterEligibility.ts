import { getMLBTeamLeague } from "./getMLBTeamLeague";

export async function loadOpeningRosterEligibility(
  teamId: number,
  date: string
): Promise<Set<number>> {
  getMLBTeamLeague(teamId);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Invalid opening roster date.");
  }

  const eligible = new Set<number>();

  for (const rosterType of ["active", "40Man"]) {
    const params = new URLSearchParams({
      rosterType,
      date,
    });

    const response = await fetch(
      `https://statsapi.mlb.com/api/v1/teams/${teamId}/roster?${params}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error(
        `Opening roster request failed: ${response.status}`
      );
    }

    const data = await response.json();

    if (
      !Array.isArray(data.roster) ||
      data.roster.length === 0
    ) {
      throw new Error("Missing historical opening roster.");
    }

    for (const entry of data.roster) {
      const playerId = entry.person?.id;

      if (
        !Number.isSafeInteger(playerId) ||
        playerId <= 0
      ) {
        throw new Error("Invalid opening roster player.");
      }

      const status = entry.status?.description ?? "";

      if (
        rosterType === "active" ||
        /^(Injured|Disabled) (7|10|15|60)[ -]Day$/i.test(status)
      ) {
        eligible.add(playerId);
      }
    }
  }

  return eligible;
}
