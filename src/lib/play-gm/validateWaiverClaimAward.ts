import type { GMUniverse } from "./universeTypes";
import { evaluateWaiverWindow } from "./evaluateWaiverWindow";

export type GMWaiverClaimAwardEligibility = {
  eligible: boolean;
  reason: string;
};

export function validateWaiverClaimAward(
  universe: GMUniverse,
  claimId: string
): GMWaiverClaimAwardEligibility {
  function reject(
    reason: string
  ): GMWaiverClaimAwardEligibility {
    return { eligible: false, reason };
  }

  const claims = (universe.waiverClaims ?? []).filter(
    claim => claim.id === claimId
  );

  if (claims.length !== 1) {
    return reject("Missing or duplicate waiver claim.");
  }

  const claim = claims[0];

  if (claim.status !== "pending") {
    return reject("Waiver claim is not pending.");
  }

  if (
    claim.resolvedDate !== null ||
    claim.resolutionReason !== null
  ) {
    return reject("Pending claim contains resolution data.");
  }

  const records = (universe.dfaRecords ?? []).filter(
    record => record.id === claim.dfaRecordId
  );

  if (records.length !== 1) {
    return reject("Missing or duplicate DFA record.");
  }

  const record = records[0];

  if (
    record.playerId !== claim.playerId ||
    record.teamId !== claim.originatingTeamId
  ) {
    return reject("Waiver claim does not match DFA record.");
  }

  if (record.status !== "on-waivers") {
    return reject("Player is not currently on waivers.");
  }

  const window = evaluateWaiverWindow(
    record,
    universe.currentDate
  );

  if (!window.readyForResolution) {
    return reject("Waiver claim window has not closed.");
  }

  if (
    !record.waiverStartDate ||
    !record.waiverDeadline ||
    claim.submittedDate < record.waiverStartDate ||
    claim.submittedDate >= record.waiverDeadline
  ) {
    return reject("Claim was submitted outside the waiver window.");
  }

  const originatingTeam = universe.teams.find(
    team => team.id === claim.originatingTeamId
  );

  const claimingTeam = universe.teams.find(
    team => team.id === claim.claimingTeamId
  );

  if (!originatingTeam || !claimingTeam) {
    return reject("Waiver organization not found.");
  }

  if (originatingTeam.id === claimingTeam.id) {
    return reject("Organization cannot claim its own player.");
  }

  const player = universe.players.find(
    entry => entry.id === claim.playerId
  );

  if (!player) {
    return reject("Claimed player not found.");
  }

  if (
    player.organizationId !== originatingTeam.id ||
    !originatingTeam.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    return reject("Claimed player has inconsistent roster status.");
  }

  if (
    universe.teams.some(
      team =>
        team.id !== originatingTeam.id &&
        team.playerIds.includes(player.id)
    )
  ) {
    return reject("Claimed player has conflicting roster ownership.");
  }

  const fortyManCount = universe.players.filter(
    entry =>
      entry.organizationId === claimingTeam.id &&
      entry.onFortyMan
  ).length;

  if (fortyManCount >= 40) {
    return reject("Claiming organization has no 40-man roster space.");
  }

  return {
    eligible: true,
    reason: "Waiver claim is eligible for award.",
  };
}
