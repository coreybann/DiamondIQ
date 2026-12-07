import type { GMPlayer } from "./universeTypes";
import type {
  GMHistoricalOutrightTransaction,
} from "./loadHistoricalOutrightTransactions";
import {
  evaluateOutrightAssignmentRights,
} from "./evaluateOutrightAssignmentRights";
import {
  reconstructPlayerServiceTime,
} from "./reconstructPlayerServiceTime";

type ServiceEstimate = ReturnType<
  typeof reconstructPlayerServiceTime
>;

export function evaluateHistoricalAssignmentRights(
  player: GMPlayer,
  outrightHistory: readonly GMHistoricalOutrightTransaction[],
  serviceEstimate: ServiceEstimate | null,
  referenceDate: string
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(referenceDate) ||
    !Number.isFinite(Date.parse(referenceDate)) ||
    new Date(referenceDate).toISOString().slice(0, 10)
      !== referenceDate
  ) {
    throw new Error("Invalid assignment rights reference date.");
  }

  if (
    serviceEstimate &&
    serviceEstimate.referenceDate !== referenceDate
  ) {
    throw new Error("Service estimate reference date mismatch.");
  }

  const verified = player.assignmentRights ?? {
    majorLeagueServiceDays: null,
    previousCareerOutrights: null,
    priorSeasonSuperTwo: null,
  };

  const documented = new Set<number>();

  for (const transaction of outrightHistory) {
    if (transaction.playerId !== player.id) continue;
    if (transaction.date > referenceDate) continue;

    if (
      !Number.isSafeInteger(transaction.transactionId) ||
      transaction.transactionId <= 0
    ) {
      throw new Error("Invalid historical outright transaction.");
    }

    documented.add(transaction.transactionId);
  }

  const documentedPreviousOutrights = documented.size;

  const conflictingOutrightEvidence =
    verified.previousCareerOutrights !== null &&
    documentedPreviousOutrights >
      verified.previousCareerOutrights;

  // Validate existing assignment-rights information.
  evaluateOutrightAssignmentRights(player);

  // A documented previous outright establishes positive
  // history without proving the exact career total.
  const evaluationPlayer: GMPlayer = {
    ...player,
    assignmentRights: {
      ...verified,
      previousCareerOutrights:
        documentedPreviousOutrights > 0
          ? Math.max(
              verified.previousCareerOutrights ?? 0,
              documentedPreviousOutrights
            )
          : verified.previousCareerOutrights,
    },
  };

  const rights = evaluateOutrightAssignmentRights(
    evaluationPlayer
  );

  return {
    playerId: player.id,
    referenceDate,
    verifiedAssignmentRights: { ...verified },
    documentedPreviousOutrights,
    estimatedServiceDays:
      serviceEstimate?.estimatedServiceDays ?? null,
    serviceEstimateRequiresReview:
      serviceEstimate?.requiresReview ?? null,
    conflictingOutrightEvidence,
    rights: {
      ...rights,
      outrightHistoryKnown:
        verified.previousCareerOutrights !== null &&
        !conflictingOutrightEvidence,
      requiresReview:
        rights.requiresReview ||
        conflictingOutrightEvidence,
      canAssignWithoutConsentOrElection:
        rights.canAssignWithoutConsentOrElection &&
        !conflictingOutrightEvidence,
    },
  };
}
