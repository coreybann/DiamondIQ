export type OrganizationalFamiliarityInput = {
  teamId: number;
  formerTeamId: number | null;
  previousTeamIds?: readonly number[];
};

export function evaluateOrganizationalFamiliarity(
  input: OrganizationalFamiliarityInput
) {
  const {
    teamId,
    formerTeamId,
    previousTeamIds = [],
  } = input;

  const validId = (id: number) =>
    Number.isSafeInteger(id) && id > 0;

  if (
    !validId(teamId) ||
    (formerTeamId !== null && !validId(formerTeamId)) ||
    !previousTeamIds.every(validId)
  ) {
    throw new Error("Invalid organizational familiarity input.");
  }

  const returningToFormerTeam =
    formerTeamId === teamId;

  const previouslyPlayedForTeam =
    previousTeamIds.includes(teamId);

  const familiarityScore = returningToFormerTeam
    ? 90
    : previouslyPlayedForTeam
      ? 75
      : 50;

  const relationship = returningToFormerTeam
    ? "returning"
    : previouslyPlayedForTeam
      ? "previous-organization"
      : "neutral";

  return {
    teamId,
    familiarityScore,
    relationship,
    returningToFormerTeam,
    previouslyPlayedForTeam,
  };
}
