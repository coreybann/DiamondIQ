import type { GMUniverse } from "./universeTypes";

import {
  GM_RULE_FIVE_DRAFT_RULES,
  type GMRuleFiveEligibilityRecord,
} from "./ruleFiveDraftTypes";

export function evaluateRuleFiveEligibility(
  universe: GMUniverse,
  teamId: number,
  playerId: number
): GMRuleFiveEligibilityRecord {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  const result: GMRuleFiveEligibilityRecord = {
    playerId,
    organizationId: teamId,
    eligible: false,
    protected: false,
    requiredProfessionalSeasons: null,
    completedProfessionalSeasons: null,
    reason: "",
  };

  function reject(
    reason: string
  ): GMRuleFiveEligibilityRecord {
    return { ...result, reason };
  }

  if (!team) {
    return reject("Organization not found.");
  }

  if (!player) {
    return reject("Player not found.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    return reject(
      "Player does not belong to this organization."
    );
  }

  result.protected = player.onFortyMan;

  if (player.rosterStatus === "free-agent") {
    return reject("Free agents are not draft eligible.");
  }

  if (
    player.rosterStatus === "designated-for-assignment" ||
    (universe.dfaRecords ?? []).some(
      record =>
        record.playerId === playerId &&
        record.resolvedDate === null
    )
  ) {
    return reject(
      "Player has an unresolved designation."
    );
  }

  if (
    (universe.ruleFiveRosterObligations ?? []).some(
      obligation =>
        obligation.playerId === playerId &&
        [
          "active",
          "waivers",
          "return-pending",
        ].includes(obligation.status)
    )
  ) {
    return reject(
      "Player has an unresolved Rule 5 obligation."
    );
  }

  const serviceRecords =
    (universe.ruleFiveProfessionalService ?? [])
      .filter(record => record.playerId === playerId);

  if (serviceRecords.length !== 1) {
    return reject(
      serviceRecords.length === 0
        ? "Professional service information unavailable."
        : "Conflicting professional service records."
    );
  }

  const service = serviceRecords[0];

  const signingAge =
    service.ageAtFirstProfessionalSigning;

  const seasons =
    service.completedProfessionalSeasons;

  if (
    service.source === "unknown" ||
    signingAge === null ||
    seasons === null
  ) {
    return reject(
      "Professional service information incomplete."
    );
  }

  if (
    !Number.isSafeInteger(signingAge) ||
    signingAge < 16 ||
    !Number.isSafeInteger(seasons) ||
    seasons < 0
  ) {
    return reject(
      "Invalid professional service information."
    );
  }

  const required =
    signingAge <=
      GM_RULE_FIVE_DRAFT_RULES.youngerSigningAgeMaximum
      ? GM_RULE_FIVE_DRAFT_RULES.youngerSigningRequiredSeasons
      : GM_RULE_FIVE_DRAFT_RULES.olderSigningRequiredSeasons;

  result.requiredProfessionalSeasons = required;
  result.completedProfessionalSeasons = seasons;

  if (seasons < required) {
    return reject(
      "Required professional service not completed."
    );
  }

  return {
    ...result,
    eligible: true,
    reason: result.protected
      ? "Service eligible but protected by 40-man roster."
      : "Eligible and exposed to the Rule 5 Draft.",
  };
}

export function isRuleFiveDraftSelectable(
  universe: GMUniverse,
  teamId: number,
  playerId: number
): boolean {
  const result = evaluateRuleFiveEligibility(
    universe,
    teamId,
    playerId
  );

  return result.eligible && !result.protected;
}
