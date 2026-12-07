import {
  integrateFranchiseMinorLeagues,
} from "./integrateFranchiseMinorLeagues";

import { integrateFranchiseNews } from "./integrateFranchiseNews";
import { integrateFranchiseAwards } from "./integrateFranchiseAwards";
import {
  integratePlayerCareerHistory,
} from "./integratePlayerCareerHistory";

import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import {
  integrateFranchiseInternationalFreeAgency,
} from "./integrateFranchiseInternationalFreeAgency";

import { integrateFranchiseRuleFive, isRuleFiveBlockingCalendar } from "./integrateFranchiseRuleFive";
import { runAIContractExtensions } from "./runAIContractExtensions";
import { integrateOffseasonRollover } from "./integrateOffseasonRollover";
import { integrateFranchisePostseason } from "./integrateFranchisePostseason";
import {
  integrateFranchiseDraft,
  isDraftBlockingCalendar,
} from "./integrateFranchiseDraft";

import { runDailyPlayerHealth } from "./runDailyPlayerHealth";
import {
  integrateFranchiseGameSimulation,
  type GMCalendarSimulationInputs,
} from "./integrateFranchiseGameSimulation";

import { runDailySpringTraining } from "./runDailySpringTraining";
import { runAIContractOptionRound } from "./runAIContractOptionRound";
import { loadContractPayrollConfirmations } from "./loadContractPayrollConfirmations";
import { runScheduledAIArbitration } from "./runScheduledAIArbitration";
import { runDailyContractLifecycle } from "./runDailyContractLifecycle";
import { runAIRosterManagement } from "./runAIRosterManagement";
import { initializeMinorLeagueOptions } from "./initializeMinorLeagueOptions";
import { updateMinorLeagueOptionAccounting } from "./updateMinorLeagueOptionAccounting";
import type { GMUniverse } from "./universeTypes";
import { runDailyTradeRound } from "./runDailyTradeRound";
import { runAIMinorLeagueSignings } from "./runAIMinorLeagueSignings";
import { runDailyFreeAgencyRound } from "./runDailyFreeAgencyRound";
import { runDailyDFAResolution } from "./runDailyDFAResolution";
import { updateFranchiseUniverse } from "./updateFranchiseUniverse";

type Inputs = Parameters<typeof runDailyDFAResolution>;

export type FranchiseDayInputs = {
  gameSimulationInputs?: GMCalendarSimulationInputs;
  regularSeasonEndDate?: string;
  arbitrationTenderDeadline?: string;
  arbitrationHearingWindow?: {
    startDate: string;
    endDate: string;
  };
  humanTeamId: number;
  regularSeasonOpeningDate: Inputs[2];
  championshipSeasonStartDates: Inputs[3];
  valuations: Inputs[4];
  projections: Inputs[5];
  historicalWarByPlayer: Inputs[6];
  protections: Inputs[7];
  payrollInclusionByPlayer?: Inputs[8];
  releaseFinancialInputs?: Inputs[9];
  releaseRemainingSalary?: Inputs[10];
};



export function processFranchiseDay(
  universe: GMUniverse,
  inputs: FranchiseDayInputs
) {
  if (
    isDraftBlockingCalendar(universe) &&
    isManagementActionAuthorized(
      universe,
      inputs.humanTeamId,
      inputs.humanTeamId,
      "amateurDraft",
      "ai"
    )
  ) {
    universe = integrateFranchiseDraft(
      universe,
      inputs.humanTeamId,
      inputs.gameSimulationInputs?.franchiseSeed ??
        universe.initializedAt
    ).universe;
  }

  if (isDraftBlockingCalendar(universe)) {
    throw new Error(
      "Complete the remaining amateur draft selections in the Draft Center before advancing the calendar."
    );
  }

  if (
    universe.ruleFiveDraft?.status === "in-progress"
  ) {
    throw new Error(
      "Complete your Rule 5 Draft selections before advancing the calendar."
    );
  }

  if (
    (universe.ruleFiveRosterObligations ?? []).some(
      record =>
        record.status === "return-pending" &&
        record.originalOrganizationId === inputs.humanTeamId
    )
  ) {
    throw new Error(
      "Resolve pending Rule 5 return offers before advancing the calendar."
    );
  }

  // Give AI organizations a trade opportunity before
  // pending designations enter automated waiver processing.
  const preWaiverTradeRound = runDailyTradeRound(
    universe,
    inputs.humanTeamId,
    inputs.projections,
    inputs.historicalWarByPlayer,
    true
  );

  const daily = runDailyDFAResolution(
    preWaiverTradeRound.universe,
    inputs.humanTeamId,
    inputs.regularSeasonOpeningDate,
    inputs.championshipSeasonStartDates,
    inputs.valuations,
    inputs.projections,
    inputs.historicalWarByPlayer,
    inputs.protections,
    inputs.payrollInclusionByPlayer,
    inputs.releaseFinancialInputs,
    inputs.releaseRemainingSalary
  );

  const blockingReleaseReview =
    daily.releaseRound.requiresReview;

  const blockingPlayerDecision =
    daily.releaseRound.summary.awaitingPlayerDecision > 0;

  const blockingAIReview = daily.requiresAIReview;

  const canAdvance =
    daily.canAdvanceToNextDay &&
    !blockingReleaseReview &&
    !blockingPlayerDecision &&
    !blockingAIReview &&
    !isRuleFiveBlockingCalendar(daily.universe) &&
    !(
      daily.universe.ruleFiveDraft?.status === "ready" &&
      daily.universe.currentDate >=
        daily.universe.ruleFiveDraft.draftDate
    );

  const targetDate =
    daily.nextDayAdvancement.requestedDate;

  // Season transitions require the season lifecycle engine.
  const seasonTransitionRequired =
    (targetDate.slice(0, 4) !==
    universe.currentDate.slice(0, 4)) && Number(targetDate.slice(0, 4)) !== universe.season;

  const advanced =
    canAdvance && !seasonTransitionRequired;

  const tradeRound = advanced
    ? runDailyTradeRound(
        {
          ...daily.universe,
          currentDate: targetDate,
        },
        inputs.humanTeamId,
        inputs.projections,
        inputs.historicalWarByPlayer
      )
    : null;

  const postTradeUniverse: GMUniverse =
    tradeRound?.universe ?? daily.universe;

  const aiArbitrationRound = advanced
    ? runScheduledAIArbitration(
        postTradeUniverse,
        inputs.humanTeamId,
        inputs.projections,
        inputs.arbitrationTenderDeadline ?? null
      )
    : null;

  const postArbitrationUniverse: GMUniverse =
    aiArbitrationRound?.universe ?? postTradeUniverse;

  const aiContractOptionRound = advanced
    ? runAIContractOptionRound(
        postArbitrationUniverse,
        inputs.humanTeamId,
        inputs.projections
      )
    : null;

  const postOptionUniverse: GMUniverse =
    aiContractOptionRound?.universe ?? postArbitrationUniverse;

  const contractLifecycleRound = advanced
    ? runDailyContractLifecycle(
        postOptionUniverse,
        new Set([
          ...loadContractPayrollConfirmations(
            postArbitrationUniverse
          ).keys(),
          ...[...(inputs.payrollInclusionByPlayer ?? new Map())]
            .filter(([, included]) => included === true)
            .map(([playerId]) => playerId),
        ]),
        inputs.arbitrationHearingWindow
      )
    : null;

  const preHealthUniverse: GMUniverse =
    contractLifecycleRound?.universe ?? postTradeUniverse;

  const healthRound = advanced
    ? runDailyPlayerHealth(
        preHealthUniverse,
        inputs.humanTeamId,
        preHealthUniverse.currentDate.slice(5, 7) === "09"
          ? 28
          : 26
      )
    : null;

  const postContractUniverse =
    healthRound?.universe ?? preHealthUniverse;


  const freeAgencyRound = advanced
    ? runDailyFreeAgencyRound(
        postContractUniverse,
        inputs.humanTeamId,
        inputs.valuations,
        inputs.projections,
        inputs.historicalWarByPlayer
      )
    : null;

  const postFreeAgencyUniverse: GMUniverse =
    freeAgencyRound?.universe ?? postContractUniverse;

  const aiMinorLeagueRound = advanced
    ? runAIMinorLeagueSignings(
        postFreeAgencyUniverse,
        inputs.humanTeamId,
        0.8
      )
    : null;

  const postMinorLeagueUniverse =
    aiMinorLeagueRound?.universe ?? postFreeAgencyUniverse;

  const rosterUniverse = advanced
    ? initializeMinorLeagueOptions(postMinorLeagueUniverse)
    : postMinorLeagueUniverse;

  const accountedUniverse: GMUniverse =
    advanced && inputs.regularSeasonEndDate
      ? updateMinorLeagueOptionAccounting(
          rosterUniverse,
          inputs.regularSeasonOpeningDate,
          inputs.regularSeasonEndDate
        )
      : rosterUniverse;

  const aiRosterRound =
    advanced && inputs.regularSeasonEndDate
      ? runAIRosterManagement(
          accountedUniverse,
          inputs.humanTeamId,
          inputs.regularSeasonOpeningDate,
          inputs.regularSeasonEndDate,
          inputs.projections
        )
      : null;

  const preSpringUniverse: GMUniverse =
    aiRosterRound?.universe ?? accountedUniverse;

  const springStart = new Date(
    inputs.regularSeasonOpeningDate + "T00:00:00Z"
  );

  springStart.setUTCDate(
    springStart.getUTCDate() - 42
  );

  const springTrainingRound =
    advanced &&
    Number(inputs.regularSeasonOpeningDate.slice(0, 4)) ===
      preSpringUniverse.season
      ? runDailySpringTraining(
          preSpringUniverse,
          inputs.humanTeamId,
          springStart.toISOString().slice(0, 10),
          inputs.regularSeasonOpeningDate,
          inputs.projections
        )
      : null;

  const preGameUniverse: GMUniverse = springTrainingRound?.universe ?? preSpringUniverse;

  const gameSimulationRound =
    advanced && inputs.gameSimulationInputs
      ? integrateFranchiseGameSimulation(
          preGameUniverse,
          inputs.gameSimulationInputs
        )
      : null;

  const prePostseasonUniverse: GMUniverse =
    gameSimulationRound?.universe ?? preGameUniverse;

  const postseasonRound = advanced
    ? integrateFranchisePostseason(
        prePostseasonUniverse
      )
    : null;

  const preDraftUniverse =
    postseasonRound?.universe ??
    prePostseasonUniverse;


  const draftRound = advanced
    ? integrateFranchiseDraft(
        preDraftUniverse,
        inputs.humanTeamId,
        inputs.gameSimulationInputs?.franchiseSeed ??
          preDraftUniverse.initializedAt
      )
    : null;

  const preRuleFiveUniverse: GMUniverse =
    draftRound?.universe ?? preDraftUniverse;

  const ruleFiveRound =
    advanced ||
    (
      preRuleFiveUniverse.ruleFiveDraft?.status === "ready" &&
      preRuleFiveUniverse.currentDate ===
        preRuleFiveUniverse.ruleFiveDraft.draftDate
    ) ||
    isRuleFiveBlockingCalendar(preRuleFiveUniverse)
    ? integrateFranchiseRuleFive(
        preRuleFiveUniverse,
        inputs.humanTeamId,
        inputs.regularSeasonOpeningDate,
        inputs.regularSeasonEndDate
      )
    : null;

  const preExtensionUniverse: GMUniverse =
    ruleFiveRound?.universe ?? preRuleFiveUniverse;

  const aiExtensionRound = advanced
    ? runAIContractExtensions(
        preExtensionUniverse,
        inputs.humanTeamId,
        Array.from(inputs.projections.values())
      )
    : null;

  const preRolloverUniverse: GMUniverse =
    aiExtensionRound?.universe ?? preExtensionUniverse;

  const offseasonRollover = advanced
    ? integrateOffseasonRollover(
        preRolloverUniverse,
        inputs.gameSimulationInputs?.franchiseSeed ??
          preRolloverUniverse.initializedAt,
        new Set<number>(
          loadContractPayrollConfirmations(
            preRolloverUniverse
          ).keys()
        )
      )
    : null;

  const postRolloverUniverse: GMUniverse =
    offseasonRollover?.universe ?? preRolloverUniverse;

  const preInternationalUniverse: GMUniverse =
    advanced
      ? integrateFranchiseMinorLeagues(
          postRolloverUniverse,
          inputs.humanTeamId,
          inputs.gameSimulationInputs?.franchiseSeed ??
            postRolloverUniverse.initializedAt
        )
      : postRolloverUniverse;

  const internationalRound = advanced
    ? integrateFranchiseInternationalFreeAgency(
        preInternationalUniverse,
        inputs.humanTeamId,
        inputs.gameSimulationInputs?.franchiseSeed ??
          preInternationalUniverse.initializedAt
      )
    : null;

  const updatedUniverse: GMUniverse =
    integrateFranchiseNews(
      integrateFranchiseAwards(
        integratePlayerCareerHistory(
          internationalRound?.universe ??
          preInternationalUniverse
        )
      )
    );




  return {
    universe: updatedUniverse,
    ruleFiveRound,
    gameSimulationRound,
    daily,
    preWaiverTradeRound,
    tradeRound,
    aiArbitrationRound,
    aiContractOptionRound,
    springTrainingRound,
    contractLifecycleRound,
    freeAgencyRound,
    freeAgentSignings:
      (freeAgencyRound?.summary.playersSigned ?? 0) +
      (aiMinorLeagueRound?.signings ?? 0),
    transactionsCreated:
      updatedUniverse.transactions.length -
      universe.transactions.length,
    tradesCompleted:
      preWaiverTradeRound.summary.completed +
      (tradeRound?.summary.completed ?? 0),
    advanced,
    previousDate: universe.currentDate,
    currentDate: updatedUniverse.currentDate,
    seasonTransitionRequired,
    reason: advanced
      ? null
      : blockingReleaseReview
        ? "Release waiver resolution requires review."
        : blockingPlayerDecision
          ? "Release waiver player decision remains pending."
          : blockingAIReview
            ? "Unresolved AI transactions require review."
            : seasonTransitionRequired
              ? "Season transition requires processing."
              : ruleFiveRound?.awaitingStandings
                ? "Previous-season standings are required for the Rule 5 Draft."
                : isRuleFiveBlockingCalendar(updatedUniverse)
                  ? "Resolve pending Rule 5 Draft actions."
                  : daily.nextDayAdvancement.reason,
  };
}

export async function advanceFranchiseDay(
  franchiseId: string,
  inputs: FranchiseDayInputs,
  expectedRevision: number
) {
  let processing:
    ReturnType<typeof processFranchiseDay> | null = null;

  const franchise = await updateFranchiseUniverse(
    franchiseId,
    universe => {
      processing = processFranchiseDay(
        universe,
        inputs
      );

      return processing.universe;
    },
    expectedRevision
  );

  if (processing === null) {
    throw new Error("Daily franchise processing did not run.");
  }

  return {
    franchise,
    processing: processing as ReturnType<typeof processFranchiseDay>,
  };
}
