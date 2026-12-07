import type { GMUniverse } from "./universeTypes";
import type {
  GMReleaseWaiverRecord,
} from "./releaseWaiverTypes";
import {
  validateReleaseWaiverPlayerDecision,
  type ReleaseWaiverPlayerDecision,
} from "./validateReleaseWaiverPlayerDecision";

export function recordReleaseWaiverPlayerDecision(
  universe: GMUniverse,
  releaseRecordId: string,
  decision: ReleaseWaiverPlayerDecision
): GMUniverse {
  const validation = validateReleaseWaiverPlayerDecision(
    universe,
    releaseRecordId,
    decision
  );

  if (
    !validation.valid ||
    validation.playerId === null ||
    validation.claimingTeamId === null ||
    validation.winningClaimId === null
  ) {
    throw new Error(
      validation.reason ??
        "Invalid release waiver player decision."
    );
  }

  const records = universe.releaseWaiverRecords ?? [];

  const record = records.find(
    entry => entry.id === releaseRecordId
  )!;

  const player = universe.players.find(
    entry => entry.id === validation.playerId
  )!;

  const claimingTeam = universe.teams.find(
    entry => entry.id === validation.claimingTeamId
  )!;

  const updatedRecord: GMReleaseWaiverRecord = {
    ...record,
    playerDecision: decision,
    playerDecisionDate: universe.currentDate,
  };

  const description =
    decision === "accepted"
      ? `${player.name} accepted the unconditional release waiver assignment to ${claimingTeam.name}. Acquisition pending.`
      : `${player.name} rejected the unconditional release waiver assignment to ${claimingTeam.name}. Release resolution pending.`;

  return {
    ...universe,
    releaseWaiverRecords: records.map(
      entry =>
        entry.id === releaseRecordId
          ? updatedRecord
          : entry
    ),
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [
          record.originatingTeamId,
          claimingTeam.id,
        ],
        playerIds: [player.id],
        description,
      },
    ],
  };
}
