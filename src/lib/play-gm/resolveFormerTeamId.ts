import type { GMUniverse } from "./universeTypes";

export function resolveFormerTeamId(
  universe: GMUniverse,
  formerTeam: string | null | undefined
): number | null {
  if (!formerTeam?.trim()) {
    return null;
  }

  const normalize = (value: string) =>
    value.toLowerCase().replace(/[^a-z0-9]/g, "");

  const normalized = normalize(formerTeam);

  if (!normalized) {
    return null;
  }

  const matches = universe.teams.filter(
    (team) =>
      normalize(team.name) === normalized ||
      normalize(team.abbreviation) === normalized
  );

  return matches.length === 1
    ? matches[0].id
    : null;
}
