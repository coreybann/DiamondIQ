import type { GMUniverse } from "./universeTypes";

export function evaluateHumanOutrightDecisions(
  universe: GMUniverse,
  humanTeamId: number
) {
  if (
    universe.teams.filter(
      team => team.id === humanTeamId
    ).length !== 1
  ) {
    throw new Error("Invalid human-controlled team.");
  }

  function dateValue(value: string): number {
    const timestamp = Date.parse(value + "T00:00:00Z");

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().slice(0, 10) !== value
    ) {
      throw new Error("Invalid DFA calendar date.");
    }

    return timestamp;
  }

  const today = dateValue(universe.currentDate);
  const records = universe.dfaRecords ?? [];

  if (
    new Set(records.map(record => record.id)).size !==
    records.length
  ) {
    throw new Error("Duplicate DFA record identifiers.");
  }

  const decisions = records
    .filter(
      record =>
        record.teamId === humanTeamId &&
        record.status === "cleared-waivers"
    )
    .map(record => {
      const daysRemaining =
        (dateValue(record.resolutionDeadline) - today) /
        86400000;

      const urgency =
        daysRemaining < 0
          ? "overdue" as const
          : daysRemaining === 0
            ? "due-today" as const
            : daysRemaining === 1
              ? "due-tomorrow" as const
              : "pending" as const;

      return {
        recordId: record.id,
        playerId: record.playerId,
        teamId: record.teamId,
        resolutionDeadline: record.resolutionDeadline,
        daysRemaining,
        urgency,
      };
    })
    .sort(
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
      overdue: decisions.filter(
        decision => decision.urgency === "overdue"
      ).length,
      dueToday: decisions.filter(
        decision => decision.urgency === "due-today"
      ).length,
      dueTomorrow: decisions.filter(
        decision => decision.urgency === "due-tomorrow"
      ).length,
      pending: decisions.filter(
        decision => decision.urgency === "pending"
      ).length,
    },
    requiresImmediateAttention: decisions.some(
      decision => decision.daysRemaining <= 0
    ),
  };
}
