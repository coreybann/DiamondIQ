import { executeReleaseWaiverAcquisitionWithPendingFinancials } from "./executeReleaseWaiverAcquisition";
import type { GMUniverse } from "./universeTypes";
import { clearReleaseWaivers } from "./clearReleaseWaivers";
import { selectWinningReleaseWaiverClaim } from "./selectWinningReleaseWaiverClaim";
import { initializeReleaseWaiverPlayerDecision } from "./initializeReleaseWaiverPlayerDecision";
import { executeUnclaimedRelease } from "./executeUnclaimedRelease";
import { executeRejectedReleaseWaiverClaim } from "./executeRejectedReleaseWaiverClaim";
import { executeValidatedReleaseWaiverAcquisition } from "./executeValidatedReleaseWaiverAcquisition";
import type { ReleaseWaiverFinancialVerification } from "./validateReleaseWaiverFinancialVerification";
import type { ReleaseWaiverAcquisitionAuthorization } from "./authorizeReleaseWaiverAcquisition";

export type DailyReleaseFinancialInput = {
  verification: ReleaseWaiverFinancialVerification;
  authorization: ReleaseWaiverAcquisitionAuthorization;
};

type ReleaseProcessingStatus =
  | "awaiting-waiver-deadline"
  | "awaiting-player-decision"
  | "financial-review-required"
  | "unresolved-priority"
  | "released-unclaimed"
  | "released-rejected"
  | "acquired"
  | "acquired-pending-financials"
  | "execution-error";

export function runDailyReleaseWaiverResolution(
  universe: GMUniverse,
  regularSeasonOpeningDate: string,
  financialInputs: ReadonlyMap<string, DailyReleaseFinancialInput> = new Map(),
  remainingSalaryByRecord: ReadonlyMap<string, number | null> = new Map()
) {
  let updated = universe;

  const results: {
    recordId: string;
    status: ReleaseProcessingStatus;
    reason: string | null;
  }[] = [];

  const activeRecords = (universe.releaseWaiverRecords ?? [])
    .filter(record =>
      record.status !== "claimed" &&
      record.status !== "released"
    );

  for (const original of activeRecords) {
    let working = updated;
    const recordId = original.id;

    let status: ReleaseProcessingStatus;
    let reason: string | null = null;

    try {
      let record = working.releaseWaiverRecords!.find(
        entry => entry.id === recordId
      )!;

      if (record.status === "on-release-waivers") {
        if (working.currentDate <= record.waiverDeadline) {
          results.push({
            recordId,
            status: "awaiting-waiver-deadline",
            reason: null,
          });
          continue;
        }

        const selection = selectWinningReleaseWaiverClaim(
          working,
          recordId,
          regularSeasonOpeningDate
        );

        if (selection.status === "unresolved-tie") {
          results.push({
            recordId,
            status: "unresolved-priority",
            reason: "Waiver priority could not be resolved.",
          });
          continue;
        }

        working = selection.status === "no-claims"
          ? clearReleaseWaivers(working, recordId)
          : initializeReleaseWaiverPlayerDecision(
              working,
              recordId,
              regularSeasonOpeningDate
            );

        record = working.releaseWaiverRecords!.find(
          entry => entry.id === recordId
        )!;
      }

      if (record.status === "cleared-release-waivers") {
        working = executeUnclaimedRelease(
          working,
          recordId,
          remainingSalaryByRecord.get(recordId) ?? null
        );

        status = "released-unclaimed";
      } else if (
        record.status === "awaiting-player-decision" &&
        record.playerDecision === "rejected"
      ) {
        working = executeRejectedReleaseWaiverClaim(
          working,
          recordId,
          remainingSalaryByRecord.get(recordId) ?? null
        );

        status = "released-rejected";
      } else if (
        record.status === "awaiting-player-decision" &&
        record.playerDecision === "accepted"
      ) {
        const financial = financialInputs.get(recordId);

        if (financial) {
          working = executeValidatedReleaseWaiverAcquisition(
            working,
            recordId,
            financial.verification,
            financial.authorization
          );

          status = "acquired";
        } else {
          working =
            executeReleaseWaiverAcquisitionWithPendingFinancials(
              working,
              recordId
            );

          status = "acquired-pending-financials";
          reason = "Acquisition completed; financial reconciliation pending.";
        }
      } else if (
        record.status === "awaiting-player-decision" &&
        record.playerDecision === "pending"
      ) {
        status = "awaiting-player-decision";
      } else {
        throw new Error("Unexpected release waiver state.");
      }

      updated = working;
    } catch (error) {
      status = "execution-error";
      reason = error instanceof Error
        ? error.message
        : String(error);
    }

    results.push({ recordId, status, reason });
  }

  const count = (status: ReleaseProcessingStatus) =>
    results.filter(result => result.status === status).length;

  return {
    universe: updated,
    results,
    requiresReview: results.some(result =>
      result.status === "execution-error" ||
      result.status === "financial-review-required" ||
      result.status === "unresolved-priority"
    ),
    summary: {
      evaluated: results.length,
      releasedUnclaimed: count("released-unclaimed"),
      releasedRejected: count("released-rejected"),
      acquired:
        count("acquired") +
        count("acquired-pending-financials"),
      acquisitionsPendingFinancials:
        count("acquired-pending-financials"),
      awaitingDeadline: count("awaiting-waiver-deadline"),
      awaitingPlayerDecision: count("awaiting-player-decision"),
      financialReviews: count("financial-review-required"),
      unresolvedPriority: count("unresolved-priority"),
      executionErrors: count("execution-error"),
    },
  };
}
