import type { GMUniverse } from "./universeTypes";
import { evaluateWaiverWindow } from "./evaluateWaiverWindow";

export function validateWaiverClaim(
  universe: GMUniverse,
  recordId: string,
  claimingTeamId: number
) {
  const reject = (reason: string) => ({
    eligible: false,
    reason,
  });

  const records = universe.dfaRecords ?? [];
  const claims = universe.waiverClaims ?? [];

  const record = records.find(
    entry => entry.id === recordId
  );

  if (!record) {
    return reject("DFA record not found.");
  }

  if (
    records.filter(entry => entry.id === recordId).length !== 1
  ) {
    return reject("Duplicate DFA record identifiers.");
  }

  const claimingTeam = universe.teams.find(
    team => team.id === claimingTeamId
  );

  if (!claimingTeam) {
    return reject("Claiming organization not found.");
  }

  const originatingTeam = universe.teams.find(
    team => team.id === record.teamId
  );

  if (!originatingTeam) {
    return reject("Originating organization not found.");
  }

  if (claimingTeamId === record.teamId) {
    return reject(
      "Organizations cannot claim their own designated players."
    );
  }

  const player = universe.players.find(
    entry => entry.id === record.playerId
  );

  if (!player) {
    return reject("Designated player not found.");
  }

  const window = evaluateWaiverWindow(
    record,
    universe.currentDate
  );

  if (!window.canSubmitClaim) {
    return reject("Waiver claim window is not open.");
  }

  if (
    player.organizationId !== record.teamId ||
    !originatingTeam.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    return reject("Invalid designated player roster status.");
  }

  if (
    universe.teams.some(
      team =>
        team.id !== record.teamId &&
        team.playerIds.includes(player.id)
    )
  ) {
    return reject("Conflicting player roster ownership.");
  }

  if (
    records.filter(
      entry =>
        entry.playerId === player.id &&
        (
          entry.status === "pending" ||
          entry.status === "on-waivers"
        )
    ).length !== 1
  ) {
    return reject("Duplicate unresolved DFA records.");
  }

  const existingClaim = claims.find(
    claim =>
      claim.dfaRecordId === recordId &&
      claim.claimingTeamId === claimingTeamId &&
      claim.status === "pending"
  );

  if (existingClaim) {
    return reject(
      "Organization already has a pending waiver claim."
    );
  }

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
      "Claiming organization has no available 40-man roster space."
    );
  }

  return {
    eligible: true,
    reason: "Organization is eligible to submit a waiver claim.",
  };
}
