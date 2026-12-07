import {
  calculateLatestWaiverPlacementDate,
} from "./calculateLatestWaiverPlacementDate";
import type { GMUniverse } from "./universeTypes";
import {
  evaluateHumanOutrightDecisions,
} from "./evaluateHumanOutrightDecisions";

export function evaluateHumanDFADecisions(
  universe: GMUniverse,
  humanTeamId: number
) {
  const outright = evaluateHumanOutrightDecisions(
    universe,
    humanTeamId
  );

  const placementUniverse: GMUniverse = {
    ...universe,
    dfaRecords: (universe.dfaRecords ?? [])
      .filter(record => record.status === "pending")
      .map(record => ({
        ...record,
        status: "cleared-waivers" as const,
        resolutionDeadline:
          calculateLatestWaiverPlacementDate(
            record.designationDate,
            record.resolutionDeadline
          ) ?? record.resolutionDeadline,
      })),
  };

  const placement = evaluateHumanOutrightDecisions(
    placementUniverse,
    humanTeamId
  );

  const decisions = [
    ...placement.decisions.map(decision => {
      const record = universe.dfaRecords!.find(
        entry => entry.id === decision.recordId
      )!;

      const latestWaiverPlacementDate =
        calculateLatestWaiverPlacementDate(
          record.designationDate,
          record.resolutionDeadline
        );

      const waiverPlacementAvailable =
        latestWaiverPlacementDate !== null &&
        universe.currentDate >= record.designationDate &&
        universe.currentDate <= latestWaiverPlacementDate;

      const waiverPlacementStatus =
        latestWaiverPlacementDate === null
          ? "insufficient-time" as const
          : universe.currentDate < record.designationDate
            ? "not-yet-available" as const
            : universe.currentDate > latestWaiverPlacementDate
              ? "deadline-passed" as const
              : "available" as const;

      return {
        ...decision,
        actionType: "dfa-resolution" as const,
        actionDeadline: decision.resolutionDeadline,
        resolutionDeadline: record.resolutionDeadline,
        latestWaiverPlacementDate,
        waiverPlacementAvailable,
        waiverPlacementStatus,
        requiresAlternativeResolution:
          waiverPlacementStatus === "insufficient-time" ||
          waiverPlacementStatus === "deadline-passed",
      };
    }),
    ...outright.decisions.map(decision => ({
      ...decision,
      actionType: "outright-resolution" as const,
      actionDeadline: decision.resolutionDeadline,
      latestWaiverPlacementDate: null,
      waiverPlacementAvailable: false,
      waiverPlacementStatus: "not-applicable" as const,
      requiresAlternativeResolution: false,
    })),
  ].sort(
    (a, b) =>
      a.daysRemaining - b.daysRemaining ||
      a.playerId - b.playerId ||
      a.recordId.localeCompare(b.recordId)
  );

  return {
    teamId: humanTeamId,
    decisions,
    summary: {
      total: decisions.length,
      pendingDFAResolution: placement.summary.total,
      pendingOutrightResolution: outright.summary.total,
      waiverPlacementAvailable: decisions.filter(
        d => d.waiverPlacementAvailable
      ).length,
      requiresAlternativeResolution: decisions.filter(
        d => d.requiresAlternativeResolution
      ).length,
      overdue: decisions.filter(
        d => d.urgency === "overdue"
      ).length,
      dueToday: decisions.filter(
        d => d.urgency === "due-today"
      ).length,
      dueTomorrow: decisions.filter(
        d => d.urgency === "due-tomorrow"
      ).length,
      pending: decisions.filter(
        d => d.urgency === "pending"
      ).length,
    },
    requiresImmediateAttention: decisions.some(
      decision => decision.daysRemaining <= 0
    ),
  };
}
