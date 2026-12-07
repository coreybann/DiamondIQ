import type { GMUniverse } from "./universeTypes";
import { validateReleaseWaiverPlayerDecision } from "./validateReleaseWaiverPlayerDecision";

export type ReleaseWaiverAcquisitionEligibility = {
  eligible: boolean;
  reason: string | null;
  playerId: number | null;
  originatingTeamId: number | null;
  acquiringTeamId: number | null;
  winningClaimId: string | null;
  receivingFortyManCount: number | null;
  requiresFinancialReview: boolean;
};

export function evaluateReleaseWaiverAcquisitionEligibility(
  universe: GMUniverse,
  releaseRecordId: string
): ReleaseWaiverAcquisitionEligibility {
  function reject(
    reason: string
  ): ReleaseWaiverAcquisitionEligibility {
    return {
      eligible: false,
      reason,
      playerId: null,
      originatingTeamId: null,
      acquiringTeamId: null,
      winningClaimId: null,
      receivingFortyManCount: null,
      requiresFinancialReview: false,
    };
  }

  const records = universe.releaseWaiverRecords ?? [];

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
      "Release waiver record is not awaiting final resolution."
    );
  }

  if (record.playerDecision !== "accepted") {
    return reject(
      "Player has not accepted the release waiver assignment."
    );
  }

  if (
    record.playerDecisionDate === null ||
    record.resolvedDate !== null
  ) {
    return reject(
      "Invalid or previously resolved player decision."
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
    !validDate(record.playerDecisionDate) ||
    !validDate(record.waiverDeadline) ||
    record.playerDecisionDate <= record.waiverDeadline ||
    record.playerDecisionDate > universe.currentDate
  ) {
    return reject("Invalid player acceptance date.");
  }

  // Reconstruct the pre-decision state for structural
  // validation without modifying the original universe.
  const validationUniverse: GMUniverse = {
    ...universe,
    currentDate: record.playerDecisionDate,
    releaseWaiverRecords: records.map(
      entry =>
        entry.id === releaseRecordId
          ? {
              ...entry,
              playerDecision: "pending",
              playerDecisionDate: null,
            }
          : entry
    ),
  };

  const validation = validateReleaseWaiverPlayerDecision(
    validationUniverse,
    releaseRecordId,
    "accepted"
  );

  if (
    !validation.valid ||
    validation.playerId === null ||
    validation.claimingTeamId === null ||
    validation.winningClaimId === null
  ) {
    return reject(
      validation.reason ??
        "Invalid accepted release waiver assignment."
    );
  }

  const player = universe.players.find(
    entry => entry.id === validation.playerId
  )!;

  const receivingTeam = universe.teams.find(
    entry => entry.id === validation.claimingTeamId
  )!;

  const originatingTeam = universe.teams.find(
    entry => entry.id === record.originatingTeamId
  )!;

  if (
    originatingTeam.playerIds.filter(
      id => id === player.id
    ).length !== 1 ||
    universe.teams.some(
      team =>
        team.id !== originatingTeam.id &&
        team.playerIds.includes(player.id)
    )
  ) {
    return reject(
      "Inconsistent player organization membership."
    );
  }

  const receivingIds = new Set(
    receivingTeam.playerIds
  );

  if (
    receivingIds.size !== receivingTeam.playerIds.length
  ) {
    return reject(
      "Receiving organization contains duplicate players."
    );
  }

  const receivingPlayers = universe.players.filter(
    entry => entry.organizationId === receivingTeam.id
  );

  const receivingPlayerIds = new Set(
    receivingPlayers.map(entry => entry.id)
  );

  if (
    receivingPlayerIds.size !== receivingPlayers.length ||
    receivingPlayerIds.size !== receivingIds.size ||
    receivingPlayers.some(
      entry => !receivingIds.has(entry.id)
    )
  ) {
    return reject(
      "Receiving organization roster is inconsistent."
    );
  }

  for (const id of receivingIds) {
    const matches = universe.players.filter(
      entry => entry.id === id
    );

    if (
      matches.length !== 1 ||
      matches[0].organizationId !== receivingTeam.id
    ) {
      return reject(
        "Invalid receiving organization player membership."
      );
    }
  }

  const receivingFortyManCount =
    receivingPlayers.filter(
      entry => entry.onFortyMan
    ).length;

  if (receivingFortyManCount >= 40) {
    return {
      ...reject(
        "Receiving organization has no available forty-man roster spot."
      ),
      playerId: player.id,
      originatingTeamId: originatingTeam.id,
      acquiringTeamId: receivingTeam.id,
      winningClaimId: validation.winningClaimId,
      receivingFortyManCount,
    };
  }

  return {
    eligible: true,
    reason: null,
    playerId: player.id,
    originatingTeamId: originatingTeam.id,
    acquiringTeamId: receivingTeam.id,
    winningClaimId: validation.winningClaimId,
    receivingFortyManCount,
    requiresFinancialReview: true,
  };
}
