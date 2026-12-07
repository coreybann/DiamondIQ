import type { GMUniverse } from "./universeTypes";

export type ReleaseWaiverPlayerDecision =
  | "accepted"
  | "rejected";

export type ReleaseWaiverPlayerDecisionValidation = {
  valid: boolean;
  reason: string | null;
  playerId: number | null;
  claimingTeamId: number | null;
  winningClaimId: string | null;
};

export function validateReleaseWaiverPlayerDecision(
  universe: GMUniverse,
  releaseRecordId: string,
  decision: ReleaseWaiverPlayerDecision
): ReleaseWaiverPlayerDecisionValidation {
  function reject(
    reason: string
  ): ReleaseWaiverPlayerDecisionValidation {
    return {
      valid: false,
      reason,
      playerId: null,
      claimingTeamId: null,
      winningClaimId: null,
    };
  }

  if (
    decision !== "accepted" &&
    decision !== "rejected"
  ) {
    return reject("Invalid player decision.");
  }

  const records = universe.releaseWaiverRecords ?? [];
  const claims = universe.releaseWaiverClaims ?? [];

  const matches = records.filter(
    entry => entry.id === releaseRecordId
  );

  if (matches.length !== 1) {
    return reject(
      "Missing or duplicate release waiver record."
    );
  }

  const record = matches[0];

  if (record.status !== "awaiting-player-decision") {
    return reject(
      "Release waiver record is not awaiting a player decision."
    );
  }

  if (
    record.playerDecision !== "pending" ||
    record.playerDecisionDate !== null ||
    record.resolvedDate !== null
  ) {
    return reject(
      "Player decision has already been resolved."
    );
  }

  if (
    record.claimingTeamId === null ||
    record.claimingTeamId === record.originatingTeamId
  ) {
    return reject("Invalid selected claiming organization.");
  }

  const dfaMatches = (universe.dfaRecords ?? []).filter(
    entry => entry.id === record.dfaRecordId
  );

  if (dfaMatches.length !== 1) {
    return reject(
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
    return reject("Inconsistent linked DFA record.");
  }

  const players = universe.players.filter(
    entry => entry.id === record.playerId
  );

  const originatingTeams = universe.teams.filter(
    entry => entry.id === record.originatingTeamId
  );

  const claimingTeams = universe.teams.filter(
    entry => entry.id === record.claimingTeamId
  );

  if (
    players.length !== 1 ||
    originatingTeams.length !== 1 ||
    claimingTeams.length !== 1
  ) {
    return reject(
      "Missing or duplicate player or organization."
    );
  }

  const player = players[0];
  const originatingTeam = originatingTeams[0];
  const claimingTeam = claimingTeams[0];

  if (
    player.organizationId !== originatingTeam.id ||
    !originatingTeam.playerIds.includes(player.id) ||
    claimingTeam.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    return reject(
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
    return reject(
      "Duplicate unresolved release waiver records."
    );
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
    return reject("Invalid release waiver calendar.");
  }

  if (universe.currentDate <= record.waiverDeadline) {
    return reject(
      "Release waiver claim window has not closed."
    );
  }

  const openedDate = record.playerDecisionOpenedDate;
  const deadline = record.playerDecisionDeadline;

  if (openedDate !== undefined || deadline !== undefined) {
    if (
      !openedDate ||
      !deadline ||
      !validDate(openedDate) ||
      !validDate(deadline) ||
      openedDate <= record.waiverDeadline ||
      universe.currentDate < openedDate
    ) {
      return reject("Invalid release waiver decision calendar.");
    }

    const expected = new Date(openedDate + "T00:00:00Z");
    expected.setUTCDate(expected.getUTCDate() + 5);

    if (expected.toISOString().slice(0, 10) !== deadline) {
      return reject("Invalid release waiver decision deadline.");
    }

    if (
      decision === "rejected" &&
      universe.currentDate > deadline
    ) {
      return reject("Release waiver rejection deadline has passed.");
    }
  }

  const linkedClaims = claims.filter(
    entry =>
      entry.releaseWaiverRecordId === releaseRecordId
  );

  if (
    new Set(linkedClaims.map(entry => entry.id)).size !==
      linkedClaims.length ||
    new Set(
      linkedClaims.map(entry => entry.claimingTeamId)
    ).size !== linkedClaims.length
  ) {
    return reject("Duplicate release waiver claims.");
  }

  const selectedClaims = linkedClaims.filter(
    entry => entry.status === "selected"
  );

  if (selectedClaims.length !== 1) {
    return reject(
      "Exactly one selected release waiver claim is required."
    );
  }

  const selected = selectedClaims[0];

  if (
    selected.claimingTeamId !== claimingTeam.id ||
    selected.resolvedDate !== null ||
    claims.filter(
      entry => entry.id === selected.id
    ).length !== 1
  ) {
    return reject("Inconsistent selected release waiver claim.");
  }

  for (const claim of linkedClaims) {
    if (
      claim.playerId !== player.id ||
      claim.originatingTeamId !== originatingTeam.id ||
      claim.claimingTeamId === originatingTeam.id ||
      !validDate(claim.claimDate) ||
      claim.claimDate < record.waiverStartDate ||
      claim.claimDate > record.waiverDeadline ||
      universe.teams.filter(
        entry => entry.id === claim.claimingTeamId
      ).length !== 1
    ) {
      return reject(
        "Inconsistent release waiver claim history."
      );
    }

    if (claim.id === selected.id) {
      continue;
    }

    if (
      claim.status !== "unsuccessful" ||
      claim.resolvedDate === null ||
      !validDate(claim.resolvedDate) ||
      claim.resolvedDate <= record.waiverDeadline ||
      claim.resolvedDate > universe.currentDate
    ) {
      return reject(
        "Competing release waiver claim remains unresolved or invalid."
      );
    }
  }

  return {
    valid: true,
    reason: null,
    playerId: player.id,
    claimingTeamId: claimingTeam.id,
    winningClaimId: selected.id,
  };
}
