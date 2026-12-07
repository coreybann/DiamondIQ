export type GMMLBLeague = "AL" | "NL";

const AMERICAN_LEAGUE = new Set([
  108, 110, 111, 114, 116,
  117, 118, 133, 136, 139,
  140, 141, 142, 145, 147,
]);

const NATIONAL_LEAGUE = new Set([
  109, 112, 113, 115, 119,
  120, 121, 134, 135, 137,
  138, 143, 144, 146, 158,
]);

export function getMLBTeamLeague(
  teamId: number
): GMMLBLeague {
  if (AMERICAN_LEAGUE.has(teamId)) {
    return "AL";
  }

  if (NATIONAL_LEAGUE.has(teamId)) {
    return "NL";
  }

  throw new Error(
    `Unknown MLB organization: ${teamId}.`
  );
}
