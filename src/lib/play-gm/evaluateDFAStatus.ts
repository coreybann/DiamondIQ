import type { GMDFARecord } from "./dfaTypes";
import { calculateDFADeadline } from "./calculateDFADeadline";

function parseDate(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Invalid DFA evaluation date.");
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Invalid DFA evaluation date.");
  }

  return date.getTime();
}

function countDFAResolutionDays(
  start: number,
  end: number
): number {
  if (end < start) {
    return -countDFAResolutionDays(end, start);
  }

  const date = new Date(start);
  let countedDays = 0;

  while (date.getTime() < end) {
    date.setUTCDate(date.getUTCDate() + 1);

    const month = date.getUTCMonth() + 1;
    const day = date.getUTCDate();

    const holidayExclusion =
      (month === 12 && day >= 25) ||
      (month === 1 && day === 1);

    if (!holidayExclusion) {
      countedDays++;
    }
  }

  return countedDays;
}

export function evaluateDFAStatus(
  record: GMDFARecord,
  currentDate: string
) {
  const current = parseDate(currentDate);
  const designation = parseDate(record.designationDate);
  const deadline = parseDate(record.resolutionDeadline);

  if (
    record.resolutionDeadline !==
    calculateDFADeadline(record.designationDate)
  ) {
    throw new Error("Invalid DFA resolution deadline.");
  }

  if (current < designation) {
    throw new Error("Current date precedes DFA designation.");
  }

  const elapsedDays =
    countDFAResolutionDays(designation, current);

  const daysRemaining =
    countDFAResolutionDays(current, deadline);

  const unresolved =
    record.status === "pending" ||
    record.status === "on-waivers" ||
    record.status === "cleared-waivers";

  const overdue = unresolved && current > deadline;

  const deadlineReached =
    unresolved && current >= deadline;

  const approachingDeadline =
    unresolved &&
    daysRemaining > 0 &&
    daysRemaining <= 2;

  const urgency =
    !unresolved
      ? "resolved"
      : overdue
        ? "overdue"
        : deadlineReached
          ? "deadline"
          : approachingDeadline
            ? "urgent"
            : "normal";

  return {
    recordId: record.id,
    playerId: record.playerId,
    teamId: record.teamId,
    status: record.status,
    designationDate: record.designationDate,
    resolutionDeadline: record.resolutionDeadline,
    currentDate,
    elapsedDays,
    daysRemaining,
    unresolved,
    overdue,
    deadlineReached,
    approachingDeadline,
    requiresImmediateAction: deadlineReached,
    urgency,
  };
}
