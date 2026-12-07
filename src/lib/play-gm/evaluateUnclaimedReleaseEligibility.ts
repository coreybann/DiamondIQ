import type { GMUniverse } from "./universeTypes";

export type UnclaimedReleaseEligibility = {
  eligible: boolean;
  reason: string | null;
  releaseRecordId: string;
  dfaRecordId: string | null;
  playerId: number | null;
  originatingTeamId: number | null;
  requiresFinancialReview: boolean;
};

export function evaluateUnclaimedReleaseEligibility(
  universe: GMUniverse,
  releaseRecordId: string
): UnclaimedReleaseEligibility {
  const base: UnclaimedReleaseEligibility = {
    eligible: false,
    reason: null,
    releaseRecordId,
    dfaRecordId: null,
    playerId: null,
    originatingTeamId: null,
    requiresFinancialReview: true,
  };

  function invalid(
    reason: string
  ): UnclaimedReleaseEligibility {
    return {
      ...base,
      reason,
    };
  }

  function validDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const parsed = new Date(`${value}T00:00:00.000Z`);

    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }

  const releaseRecords = universe.releaseWaiverRecords ?? [];

  const matches = releaseRecords.filter(
    record => record.id === releaseRecordId
  );

  if (matches.length !== 1) {
    return invalid(
      "Release waiver record is missing or duplicated."
    );
  }

  const record = matches[0];

  if (record.status !== "cleared-release-waivers") {
    return invalid(
      "Player has not cleared unconditional release waivers."
    );
  }

  if (
    record.claimingTeamId !== null ||
    record.playerDecision !== null ||
    record.playerDecisionDate !== null ||
    record.resolvedDate !== null
  ) {
    return invalid(
      "Release waiver record contains conflicting resolution information."
    );
  }

  if (
    (universe.releaseWaiverClaims ?? []).some(
      claim => claim.releaseWaiverRecordId === releaseRecordId
    )
  ) {
    return invalid(
      "Release waiver claims require separate resolution."
    );
  }

  const dfaMatches = (universe.dfaRecords ?? []).filter(
    entry => entry.id === record.dfaRecordId
  );

  if (dfaMatches.length !== 1) {
    return invalid(
      "Linked DFA record is missing or duplicated."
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
    return invalid(
      "Linked DFA record is inconsistent with the release."
    );
  }

  const players = universe.players.filter(
    player => player.id === record.playerId
  );

  const teams = universe.teams.filter(
    team => team.id === record.originatingTeamId
  );

  if (players.length !== 1 || teams.length !== 1) {
    return invalid(
      "Player or originating organization is missing or duplicated."
    );
  }

  const player = players[0];
  const team = teams[0];

  if (
    player.organizationId !== team.id ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    return invalid(
      "Player ownership or roster status is inconsistent."
    );
  }

  if (
    team.playerIds.filter(id => id === player.id).length !== 1 ||
    universe.teams.some(
      entry =>
        entry.id !== team.id &&
        entry.playerIds.includes(player.id)
    )
  ) {
    return invalid(
      "Player organization membership is inconsistent."
    );
  }

  if (
    releaseRecords.some(
      entry =>
        entry.id !== releaseRecordId &&
        entry.playerId === player.id &&
        entry.status !== "claimed" &&
        entry.status !== "released"
    )
  ) {
    return invalid(
      "Player has another unresolved release waiver record."
    );
  }

  if (
    !validDate(universe.currentDate) ||
    !validDate(record.waiverStartDate) ||
    !validDate(record.waiverDeadline) ||
    !validDate(dfa.designationDate) ||
    !validDate(dfa.resolutionDeadline)
  ) {
    return invalid(
      "Release waiver calendar contains invalid dates."
    );
  }

  if (
    record.waiverStartDate < dfa.designationDate ||
    record.waiverDeadline <= record.waiverStartDate ||
    record.waiverDeadline > dfa.resolutionDeadline ||
    universe.currentDate <= record.waiverDeadline
  ) {
    return invalid(
      "Release waiver calendar is inconsistent."
    );
  }

  if (
    (universe.releaseWaiverAcquisitionAccounting ?? []).some(
      entry => entry.releaseRecordId === releaseRecordId
    )
  ) {
    return invalid(
      "Release waiver acquisition accounting already exists."
    );
  }

  return {
    ...base,
    eligible: true,
    dfaRecordId: dfa.id,
    playerId: player.id,
    originatingTeamId: team.id,
    requiresFinancialReview: true,
  };
}
