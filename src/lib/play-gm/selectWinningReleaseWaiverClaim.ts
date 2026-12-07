import type { GMUniverse } from "./universeTypes";
import { selectWinningWaiverClaim } from "./selectWinningWaiverClaim";
import { selectWaiverPrioritySeason } from "./selectWaiverPrioritySeason";

export function selectWinningReleaseWaiverClaim(
  universe: GMUniverse,
  releaseRecordId: string,
  regularSeasonOpeningDate: string
) {
  const records = universe.releaseWaiverRecords ?? [];

  const matches = records.filter(
    entry => entry.id === releaseRecordId
  );

  if (matches.length !== 1) {
    throw new Error(
      "Missing or duplicate release waiver record."
    );
  }

  const record = matches[0];

  if (record.status !== "on-release-waivers") {
    throw new Error("Release waivers are not active.");
  }

  if (
    record.claimingTeamId !== null ||
    record.playerDecision !== null ||
    record.playerDecisionDate !== null ||
    record.resolvedDate !== null
  ) {
    throw new Error(
      "Release waiver resolution has already begun."
    );
  }

  const dfaMatches = (universe.dfaRecords ?? []).filter(
    entry => entry.id === record.dfaRecordId
  );

  if (dfaMatches.length !== 1) {
    throw new Error(
      "Missing or duplicate linked DFA record."
    );
  }

  const dfa = dfaMatches[0];

  if (
    dfa.status !== "on-release-waivers" ||
    dfa.playerId !== record.playerId ||
    dfa.teamId !== record.originatingTeamId ||
    dfa.resolvedDate !== null ||
    dfa.acquiringTeamId !== null
  ) {
    throw new Error("Inconsistent linked DFA record.");
  }

  const teams = universe.teams.filter(
    entry => entry.id === record.originatingTeamId
  );

  const players = universe.players.filter(
    entry => entry.id === record.playerId
  );

  if (teams.length !== 1 || players.length !== 1) {
    throw new Error(
      "Missing or duplicate originating organization or player."
    );
  }

  const team = teams[0];
  const player = players[0];

  if (
    player.organizationId !== team.id ||
    !team.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    throw new Error(
      "Invalid release waiver ownership or roster status."
    );
  }

  if (
    records.filter(
      entry =>
        entry.playerId === player.id &&
        entry.status !== "claimed" &&
        entry.status !== "released"
    ).length !== 1
  ) {
    throw new Error("Duplicate unresolved release waivers.");
  }

  function validDate(value: string): boolean {
    const timestamp = Date.parse(value + "T00:00:00Z");

    return (
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(timestamp) &&
      new Date(timestamp).toISOString().slice(0, 10) === value
    );
  }

  if (
    !validDate(universe.currentDate) ||
    !validDate(record.waiverStartDate) ||
    !validDate(record.waiverDeadline) ||
    !validDate(dfa.designationDate) ||
    !validDate(dfa.resolutionDeadline) ||
    record.waiverStartDate < dfa.designationDate ||
    record.waiverDeadline <= record.waiverStartDate ||
    record.waiverDeadline > dfa.resolutionDeadline
  ) {
    throw new Error("Invalid release waiver calendar.");
  }

  if (universe.currentDate <= record.waiverDeadline) {
    throw new Error(
      "Release waiver claim window has not closed."
    );
  }

  const claims = (universe.releaseWaiverClaims ?? []).filter(
    entry =>
      entry.releaseWaiverRecordId === releaseRecordId
  );

  if (
    new Set(claims.map(entry => entry.id)).size !==
      claims.length ||
    new Set(
      claims.map(entry => entry.claimingTeamId)
    ).size !== claims.length
  ) {
    throw new Error("Duplicate release waiver claims.");
  }

  for (const claim of claims) {
    if (
      claim.playerId !== player.id ||
      claim.originatingTeamId !== team.id ||
      claim.claimingTeamId === team.id ||
      claim.status !== "pending" ||
      claim.resolvedDate !== null ||
      !validDate(claim.claimDate) ||
      claim.claimDate < record.waiverStartDate ||
      claim.claimDate > record.waiverDeadline
    ) {
      throw new Error(
        "Inconsistent release waiver claim."
      );
    }

    const claimingTeams = universe.teams.filter(
      entry => entry.id === claim.claimingTeamId
    );

    if (
      claimingTeams.length !== 1 ||
      claimingTeams[0].playerIds.includes(player.id)
    ) {
      throw new Error(
        "Invalid claiming organization."
      );
    }
  }

  const priority = selectWaiverPrioritySeason(
    record.waiverDeadline,
    universe.season,
    regularSeasonOpeningDate
  );

  const selection = selectWinningWaiverClaim(
    record.originatingTeamId,
    claims.map(entry => entry.claimingTeamId),
    priority.referenceSeason,
    universe.teamStandings ?? []
  );

  const winningClaim =
    selection.winningTeamId === null
      ? null
      : claims.find(
          entry =>
            entry.claimingTeamId === selection.winningTeamId
        ) ?? null;

  return {
    ...selection,
    releaseRecordId,
    dfaRecordId: record.dfaRecordId,
    playerId: player.id,
    referenceSeason: priority.referenceSeason,
    referencePeriod: priority.referencePeriod,
    winningClaimId: winningClaim?.id ?? null,
  };
}
