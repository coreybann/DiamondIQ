import type { GMUniverse } from "./universeTypes";

import {
  createSimulatedRuleFiveCalendar,
  synchronizeRuleFiveDraftCalendar,
  isRuleFiveDraftDay,
} from "./ruleFiveDraftCalendar";

import {
  initializeRuleFiveDraft,
  type GMRuleFiveStanding,
} from "./initializeRuleFiveDraft";

import {
  runAIRuleFiveProtection,
} from "./runAIRuleFiveProtection";

import {
  runAIRuleFiveDraft,
} from "./runAIRuleFiveDraft";

import {
  processRuleFiveRosterObligations,
} from "./processRuleFiveRosterObligations";

import {
  executeRuleFiveReturn,
  synchronizeRuleFiveWaiverDisposition,
} from "./resolveRuleFiveRosterObligation";

import {
  refreshRuleFiveProfessionalService,
} from "./trackRuleFiveProfessionalService";

export function isRuleFiveBlockingCalendar(
  universe: GMUniverse
): boolean {
  return (
    universe.ruleFiveDraft?.status === "in-progress" ||
    (universe.ruleFiveRosterObligations ?? []).some(
      record => record.status === "return-pending"
    )
  );
}

export function integrateFranchiseRuleFive(
  universe: GMUniverse,
  humanTeamId: number,
  regularSeasonOpeningDate: string,
  regularSeasonEndDate?: string,
  standings?: readonly GMRuleFiveStanding[]
) {
  let current = universe;

  let provisionalSnapshot = false;
  let skippedHistoricalDraft = false;
  let awaitingStandings = false;
  let aiReturns = 0;

  const calendar =
    createSimulatedRuleFiveCalendar(current.season);

  if (!current.ruleFiveDraft) {
    if (current.currentDate > calendar.draftDate) {
      current = structuredClone(current);

      current.ruleFiveDraft = {
        modelVersion: 1,
        season: current.season,
        initializedDate: current.currentDate,
        protectionDeadline: calendar.protectionDeadline,
        draftDate: calendar.draftDate,
        status: "completed",
        eligibilityRecords: [],
        picks: [],
        currentSelectionNumber: null,
        completedDate: current.currentDate,
      };

      skippedHistoricalDraft = true;
    } else if (
      current.currentDate > calendar.protectionDeadline
    ) {
      const actualDate = current.currentDate;

      const provisional = structuredClone(current);

      provisional.currentDate =
        calendar.protectionDeadline;

      const initialized =
        synchronizeRuleFiveDraftCalendar(
          provisional,
          calendar
        );

      const nextDate = new Date(
        calendar.protectionDeadline + "T00:00:00Z"
      );

      nextDate.setUTCDate(nextDate.getUTCDate() + 1);

      initialized.currentDate =
        nextDate.toISOString().slice(0, 10);

      current = synchronizeRuleFiveDraftCalendar(
        initialized,
        calendar
      );

      current.currentDate = actualDate;
      current.ruleFiveDraft!.initializedDate = actualDate;

      provisionalSnapshot = true;

      current.transactions.push({
        id: crypto.randomUUID(),
        date: actualDate,
        type: "roster-move",
        teamIds: [],
        playerIds: [],
        description:
          "Rule 5 protection snapshot initialized from current rosters; historical protection decisions unavailable.",
      });
    }
  }

  current = synchronizeRuleFiveDraftCalendar(
    current,
    calendar
  );

  if (
    current.currentDate === calendar.protectionDeadline
  ) {
    current = runAIRuleFiveProtection(
      current,
      humanTeamId
    ).universe;
  }

  if (
    isRuleFiveDraftDay(current) &&
    current.ruleFiveDraft?.status === "ready"
  ) {
    const archived =
      current.seasonHistory?.archives.find(
        entry => entry.season === current.season - 1
      );

    const historicalStandings =
      (current.teamStandings ?? []).filter(
        entry => entry.season === current.season - 1
      );

    const draftStandings =
      standings ??
      archived?.standings?.teams ??
      historicalStandings;

    if (draftStandings?.length === 30) {
      current = initializeRuleFiveDraft(
        current,
        [...draftStandings]
      );
    } else {
      awaitingStandings = true;
    }
  }

  const aiDraft = runAIRuleFiveDraft(
    current,
    humanTeamId
  );

  current = aiDraft.universe;

  for (const record of current.dfaRecords ?? []) {
    if (record.status !== "cleared-waivers") continue;

    current = synchronizeRuleFiveWaiverDisposition(
      current,
      record.id
    );

    const obligation =
      current.ruleFiveRosterObligations?.find(
        entry =>
          entry.playerId === record.playerId &&
          entry.status === "return-pending"
      );

    if (
      !obligation ||
      obligation.originalOrganizationId === humanTeamId
    ) {
      continue;
    }

    // Provisional AI policy: reclaim exposed prospects.
    current = executeRuleFiveReturn(
      current,
      record.id,
      obligation.originalOrganizationId,
      true
    );

    aiReturns++;
  }

  const retention = regularSeasonEndDate
    ? processRuleFiveRosterObligations(
        current,
        regularSeasonOpeningDate,
        regularSeasonEndDate
      )
    : null;

  current = retention?.universe ?? current;

  return {
    universe: current,
    provisionalSnapshot,
    skippedHistoricalDraft,
    awaitingStandings,
    aiReturns,
    aiSelections: aiDraft.selections,
    awaitingHuman: aiDraft.awaitingHuman,
    retention,
    calendarBlocked:
      awaitingStandings ||
      isRuleFiveBlockingCalendar(current),
  };
}

export function archiveRuleFiveDraft(
  universe: GMUniverse
): GMUniverse {
  const draft = universe.ruleFiveDraft;

  if (!draft) return universe;

  if (draft.status !== "completed") {
    throw new Error(
      "Complete the Rule 5 Draft before season rollover."
    );
  }

  const updated = structuredClone(universe);

  const history =
    updated.ruleFiveDraftHistory ?? {
      modelVersion: 1 as const,
      completedDrafts: [],
    };

  if (!history.completedDrafts.some(
    entry => entry.season === draft.season
  )) {
    history.completedDrafts.push(
      structuredClone(draft)
    );
  }

  updated.ruleFiveDraftHistory = history;

  delete updated.ruleFiveDraft;

  return refreshRuleFiveProfessionalService(
    updated
  );
}
