import type { GMUniverse } from "./universeTypes";
import type {
  GMReleaseWaiverRecord,
  GMReleaseWaiverClaim,
} from "./releaseWaiverTypes";
import { selectWinningReleaseWaiverClaim } from "./selectWinningReleaseWaiverClaim";

export function initializeReleaseWaiverPlayerDecision(
  universe: GMUniverse,
  releaseRecordId: string,
  regularSeasonOpeningDate: string
): GMUniverse {
  const selection = selectWinningReleaseWaiverClaim(
    universe,
    releaseRecordId,
    regularSeasonOpeningDate
  );

  if (selection.status === "no-claims") {
    throw new Error(
      "Unclaimed release waivers require clearance."
    );
  }

  if (
    selection.status === "unresolved-tie" ||
    selection.winningTeamId === null ||
    selection.winningClaimId === null
  ) {
    throw new Error(
      "Release waiver priority remains unresolved."
    );
  }

  const records = universe.releaseWaiverRecords ?? [];
  const claims = universe.releaseWaiverClaims ?? [];

  const record = records.find(
    entry => entry.id === releaseRecordId
  )!;

  const winningClaim = claims.find(
    entry => entry.id === selection.winningClaimId
  );

  if (
    !winningClaim ||
    winningClaim.releaseWaiverRecordId !== releaseRecordId ||
    winningClaim.claimingTeamId !== selection.winningTeamId ||
    winningClaim.status !== "pending"
  ) {
    throw new Error(
      "Invalid winning release waiver claim."
    );
  }

  if (
    claims.filter(
      entry => entry.id === winningClaim.id
    ).length !== 1
  ) {
    throw new Error(
      "Duplicate winning release waiver claim identifier."
    );
  }

  const player = universe.players.find(
    entry => entry.id === record.playerId
  )!;

  const winningTeam = universe.teams.find(
    entry => entry.id === selection.winningTeamId
  )!;

  const decisionDeadline = new Date(
    universe.currentDate + "T00:00:00Z"
  );

  decisionDeadline.setUTCDate(
    decisionDeadline.getUTCDate() + 5
  );

  const updatedRecord: GMReleaseWaiverRecord = {
    ...record,
    status: "awaiting-player-decision",
    claimingTeamId: winningTeam.id,
    playerDecision: "pending",
    playerDecisionOpenedDate: universe.currentDate,
    playerDecisionDeadline:
      decisionDeadline.toISOString().slice(0, 10),
    playerDecisionDate: null,
    resolvedDate: null,
  };

  const updatedClaims: GMReleaseWaiverClaim[] =
    claims.map(entry => {
      if (
        entry.releaseWaiverRecordId !== releaseRecordId
      ) {
        return entry;
      }

      if (entry.id === winningClaim.id) {
        return {
          ...entry,
          status: "selected",
          resolvedDate: null,
        };
      }

      return {
        ...entry,
        status: "unsuccessful",
        resolvedDate: universe.currentDate,
      };
    });

  return {
    ...universe,
    releaseWaiverRecords: records.map(
      entry =>
        entry.id === releaseRecordId
          ? updatedRecord
          : entry
    ),
    releaseWaiverClaims: updatedClaims,
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [
          record.originatingTeamId,
          winningTeam.id,
        ],
        playerIds: [player.id],
        description:
          `${winningTeam.name} received priority on the unconditional release waiver claim for ${player.name}. Player decision pending.`,
      },
    ],
  };
}
