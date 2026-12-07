import { runAIReleaseDecisionRound } from "./runAIReleaseDecisionRound";
import type { DailyReleaseFinancialInput } from "./runDailyReleaseWaiverResolution";
import { runAIReleaseWaiverClaimRound } from "./runAIReleaseWaiverClaimRound";
import { runDailyReleaseWaiverResolution } from "./runDailyReleaseWaiverResolution";
import {
  evaluateOutrightCalendarAdvancement,
} from "./evaluateOutrightCalendarAdvancement";
import {
  runAIWaiverPlacementRound,
} from "./runAIWaiverPlacementRound";
import type { GMUniverse } from "./universeTypes";
import {
  runDailyWaiverResolution,
} from "./runDailyWaiverResolution";
import {
  runDailyOutrightResolution,
} from "./runDailyOutrightResolution";
import {
  evaluateHumanDFADecisions,
} from "./evaluateHumanDFADecisions";

type WaiverInputs = Parameters<
  typeof runDailyWaiverResolution
>;

type OutrightInputs = Parameters<
  typeof runDailyOutrightResolution
>;

export function runDailyDFAResolution(
  universe: GMUniverse,
  humanTeamId: number,
  regularSeasonOpeningDate: WaiverInputs[1],
  championshipSeasonStartDates: WaiverInputs[2],
  valuations: OutrightInputs[2],
  projections: OutrightInputs[3],
  historicalWarByPlayer: OutrightInputs[4],
  protections: OutrightInputs[5],
  payrollInclusionByPlayer: OutrightInputs[6] = new Map(),
  releaseFinancialInputs: ReadonlyMap<string, DailyReleaseFinancialInput> = new Map(),
  releaseRemainingSalary: ReadonlyMap<string, number | null> = new Map()
) {
  const humanDecisionsBefore =
    evaluateHumanDFADecisions(
      universe,
      humanTeamId
    );

  const placementRound = runAIWaiverPlacementRound(
    universe,
    humanTeamId
  );

  const waiverRound = runDailyWaiverResolution(
    placementRound.universe,
    regularSeasonOpeningDate,
    championshipSeasonStartDates
  );

  const aiReleaseDecisionRound = runAIReleaseDecisionRound(
    waiverRound.universe,
    humanTeamId,
    valuations,
    releaseRemainingSalary
  );

  const outrightRound = runDailyOutrightResolution(
    aiReleaseDecisionRound.universe,
    humanTeamId,
    valuations,
    projections,
    historicalWarByPlayer,
    protections,
    payrollInclusionByPlayer
  );



  const aiReleaseClaimRound = runAIReleaseWaiverClaimRound(
    outrightRound.universe,
    humanTeamId
  );

  const initialReleaseRound = runDailyReleaseWaiverResolution(
    aiReleaseClaimRound.universe,
    regularSeasonOpeningDate,
    releaseFinancialInputs,
    releaseRemainingSalary
  );

  const finalReleaseDecisionRound =
    runAIReleaseDecisionRound(
      initialReleaseRound.universe,
      humanTeamId,
      valuations,
      releaseRemainingSalary
    );

  const finalReleaseRound =
    runDailyReleaseWaiverResolution(
      finalReleaseDecisionRound.universe,
      regularSeasonOpeningDate,
      releaseFinancialInputs,
      releaseRemainingSalary
    );

  const releaseResults = [
    ...initialReleaseRound.results.filter(
      result => !finalReleaseRound.results.some(
        final => final.recordId === result.recordId
      )
    ),
    ...finalReleaseRound.results,
  ];

  const countReleaseStatus = (status: string) =>
    releaseResults.filter(
      result => result.status === status
    ).length;

  const releaseRound = {
    ...finalReleaseRound,
    results: releaseResults,
    requiresReview:
      finalReleaseDecisionRound.summary.executionErrors > 0 ||
      releaseResults.some(result =>
        result.status === "execution-error" ||
        result.status === "financial-review-required" ||
        result.status === "unresolved-priority"
      ),
    summary: {
      evaluated: releaseResults.length,
      releasedUnclaimed: countReleaseStatus("released-unclaimed"),
      releasedRejected: countReleaseStatus("released-rejected"),
      acquired:
        countReleaseStatus("acquired") +
        countReleaseStatus("acquired-pending-financials"),
      acquisitionsPendingFinancials:
        countReleaseStatus("acquired-pending-financials"),
      awaitingDeadline: countReleaseStatus("awaiting-waiver-deadline"),
      awaitingPlayerDecision:
        countReleaseStatus("awaiting-player-decision"),
      financialReviews:
        countReleaseStatus("financial-review-required"),
      unresolvedPriority:
        countReleaseStatus("unresolved-priority"),
      executionErrors:
        countReleaseStatus("execution-error"),
    },
  };


  const newlyClearedRecordIds =
    waiverRound.results
      .filter(result =>
        result.updated &&
        waiverRound.universe.dfaRecords?.some(
          record =>
            record.id === result.recordId &&
            record.status === "cleared-waivers"
        )
      )
      .map(result => result.recordId);

  const newlyAvailableHumanDecisions =
    outrightRound.humanDecisionsAfter.decisions.filter(
      decision =>
        newlyClearedRecordIds.includes(decision.recordId)
    );

  const unresolvedWaiverRecords =
    (releaseRound.universe.dfaRecords ?? []).filter(
      record =>
        record.status === "on-waivers" &&
        (
          !record.waiverDeadline ||
          record.waiverDeadline < universe.currentDate
        )
    );

  const humanDecisionsAfter =
    evaluateHumanDFADecisions(
      releaseRound.universe,
      humanTeamId
    );

  const nextDayAdvancement =
    evaluateOutrightCalendarAdvancement(
      releaseRound.universe,
      humanTeamId,
      outrightRound.nextDayAdvancement.requestedDate
    );

  return {
    universe: releaseRound.universe,
    humanTeamId,
    processedDate: universe.currentDate,
    placementRound,
    waiverRound,
    outrightRound,
    releaseRound,
    aiReleaseClaimRound,
    aiReleaseDecisionRound,
    humanDecisionsBefore,
    humanDecisionsAfter,
    newlyClearedRecordIds,
    newlyAvailableHumanDecisions,
    unresolvedWaiverRecords,
    nextDayAdvancement,
    canAdvanceToNextDay:
      nextDayAdvancement.canAdvance,
    requiresHumanAttention:
      humanDecisionsAfter.requiresImmediateAttention,
    requiresAIReview:
      aiReleaseDecisionRound.summary.executionErrors > 0 ||
      aiReleaseClaimRound.summary.executionErrors > 0 ||
      releaseRound.requiresReview ||
      outrightRound.requiresAIReview ||
      placementRound.summary.executionErrors > 0 ||
      placementRound.summary.alternativeResolutionRequired > 0 ||
      placementRound.results.some(
        result =>
          result.teamId !== humanTeamId &&
          result.status === "deadline-expired"
      ) ||
      waiverRound.summary.executionErrors > 0 ||
      unresolvedWaiverRecords.length > 0,
    summary: {
      aiReleaseWaiverPlacements:
        aiReleaseDecisionRound.summary.placed,
      aiReleaseAssignmentsAccepted:
        aiReleaseDecisionRound.summary.accepted,
      aiReleaseAssignmentsRejected:
        aiReleaseDecisionRound.summary.rejected,
      aiReleaseWaiverClaimsSubmitted:
        aiReleaseClaimRound.summary.claimsSubmitted,
      releaseWaiversEvaluated:
        releaseRound.summary.evaluated,
      unclaimedPlayersReleased:
        releaseRound.summary.releasedUnclaimed,
      rejectedPlayersReleased:
        releaseRound.summary.releasedRejected,
      releaseWaiverAcquisitions:
        releaseRound.summary.acquired,
      releasePlayerDecisionsPending:
        releaseRound.summary.awaitingPlayerDecision,
      releaseFinancialReviews:
        releaseRound.summary.financialReviews,
      pendingDFARecordsEvaluated:
        placementRound.summary.evaluated,
      aiPlayersPlacedOnWaivers:
        placementRound.summary.placedOnWaivers,
      humanPlacementDecisionsPending:
        placementRound.summary.awaitingGMAction,
      aiAlternativeResolutionsRequired:
        placementRound.summary.alternativeResolutionRequired,
      expiredPlacementDeadlines:
        placementRound.summary.deadlineExpired,
      waiverRecordsEvaluated:
        waiverRound.summary.evaluated,
      waiversCleared:
        waiverRound.summary.cleared,
      waiverClaimsAwarded:
        waiverRound.summary.awarded,
      outrightTransactionsExecuted:
        outrightRound.summary.executed,
      humanDecisionsPending:
        humanDecisionsAfter.summary.total,
      newHumanDecisions:
        newlyAvailableHumanDecisions.length,
      unresolvedWaivers:
        unresolvedWaiverRecords.length,
      executionErrors:
        placementRound.summary.executionErrors +
        waiverRound.summary.executionErrors +
        outrightRound.summary.executionErrors +
        releaseRound.summary.executionErrors +
        aiReleaseClaimRound.summary.executionErrors +
        aiReleaseDecisionRound.summary.executionErrors,
      transactionsCreated:
        releaseRound.universe.transactions.length -
        universe.transactions.length,
    },
  };
}
