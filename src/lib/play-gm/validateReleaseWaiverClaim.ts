import type { GMUniverse } from "./universeTypes";

export type ReleaseWaiverClaimValidation = {
  valid: boolean;
  reason: string | null;
};

export function validateReleaseWaiverClaim(
  universe: GMUniverse,
  releaseRecordId: string,
  claimingTeamId: number
): ReleaseWaiverClaimValidation {
  function reject(
    reason: string
  ): ReleaseWaiverClaimValidation {
    return { valid: false, reason };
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

  if (record.status !== "on-release-waivers") {
    return reject("Release waivers are not active.");
  }

  if (record.originatingTeamId === claimingTeamId) {
    return reject(
      "Originating organization cannot claim its own player."
    );
  }

  const claimingTeams = universe.teams.filter(
    entry => entry.id === claimingTeamId
  );

  const originatingTeams = universe.teams.filter(
    entry => entry.id === record.originatingTeamId
  );

  const players = universe.players.filter(
    entry => entry.id === record.playerId
  );

  if (
    claimingTeams.length !== 1 ||
    originatingTeams.length !== 1 ||
    players.length !== 1
  ) {
    return reject(
      "Missing or duplicate organization or player."
    );
  }

  const claimingTeam = claimingTeams[0];
  const fortyManCount = universe.players.filter(
    entry =>
      entry.organizationId === claimingTeamId &&
      entry.onFortyMan
  ).length;

  const reservedOutrightSlots =
    (universe.waiverClaims ?? []).filter(
      claim =>
        claim.claimingTeamId === claimingTeamId &&
        claim.status === "pending"
    ).length;

  const reservedReleaseSlots =
    (universe.releaseWaiverClaims ?? []).filter(
      claim =>
        claim.claimingTeamId === claimingTeamId &&
        (
          claim.status === "pending" ||
          claim.status === "selected"
        )
    ).length;

  if (
    fortyManCount +
    reservedOutrightSlots +
    reservedReleaseSlots >= 40
  ) {
    return reject(
      "Claiming organization has no unreserved 40-man roster space."
    );
  }

  const originatingTeam = originatingTeams[0];
  const player = players[0];

  if (
    player.organizationId !== originatingTeam.id ||
    !originatingTeam.playerIds.includes(player.id) ||
    claimingTeam.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    return reject("Invalid release waiver ownership or roster status.");
  }

  const dfaMatches = (universe.dfaRecords ?? []).filter(
    entry => entry.id === record.dfaRecordId
  );

  if (dfaMatches.length !== 1) {
    return reject("Missing or duplicate linked DFA record.");
  }

  const dfa = dfaMatches[0];

  if (
    dfa.status !== "on-release-waivers" ||
    dfa.playerId !== player.id ||
    dfa.teamId !== originatingTeam.id ||
    dfa.resolvedDate !== null ||
    dfa.acquiringTeamId !== null
  ) {
    return reject("Inconsistent linked DFA record.");
  }

  if (
    record.claimingTeamId !== null ||
    record.playerDecision !== null ||
    record.playerDecisionDate !== null ||
    record.resolvedDate !== null
  ) {
    return reject(
      "Release waiver resolution has already begun."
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
    return reject("Duplicate unresolved release waivers.");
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

  if (
    universe.currentDate < record.waiverStartDate ||
    universe.currentDate > record.waiverDeadline
  ) {
    return reject("Release waiver claim window is closed.");
  }

  const existingClaims = claims.filter(
    entry =>
      entry.releaseWaiverRecordId === releaseRecordId
  );

  if (
    existingClaims.some(
      entry =>
        entry.playerId !== player.id ||
        entry.originatingTeamId !== originatingTeam.id ||
        entry.claimingTeamId === originatingTeam.id ||
        entry.status !== "pending" ||
        entry.resolvedDate !== null ||
        !validDate(entry.claimDate) ||
        entry.claimDate < record.waiverStartDate ||
        entry.claimDate > universe.currentDate ||
        entry.claimDate > record.waiverDeadline
    )
  ) {
    return reject("Inconsistent existing release waiver claims.");
  }

  if (
    new Set(existingClaims.map(entry => entry.id)).size !==
      existingClaims.length ||
    new Set(
      existingClaims.map(entry => entry.claimingTeamId)
    ).size !== existingClaims.length
  ) {
    return reject("Duplicate existing release waiver claims.");
  }

  if (
    existingClaims.some(
      entry => entry.claimingTeamId === claimingTeamId
    )
  ) {
    return reject(
      "Organization has already submitted a release waiver claim."
    );
  }

  return { valid: true, reason: null };
}
