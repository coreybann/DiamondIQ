import type { GMDFARecord } from "./dfaTypes";
import { evaluateDFAStatus } from "./evaluateDFAStatus";
import { calculateWaiverDeadline } from "./calculateWaiverDeadline";

export function evaluateWaiverWindow(
  record: GMDFARecord,
  currentDate: string
) {
  const dfa = evaluateDFAStatus(
    record,
    currentDate
  );

  const base = {
    recordId: record.id,
    playerId: record.playerId,
    teamId: record.teamId,
    currentDate,
    waiverStartDate: record.waiverStartDate,
    waiverDeadline: record.waiverDeadline,
    dfaResolutionDeadline: record.resolutionDeadline,
    dfaDaysRemaining: dfa.daysRemaining,
  };

  if (!dfa.unresolved) {
    return {
      ...base,
      status: "resolved" as const,
      daysRemaining: null,
      canSubmitClaim: false,
      readyForResolution: false,
    };
  }

  if (record.status === "pending") {
    if (
      record.waiverStartDate !== null ||
      record.waiverDeadline !== null
    ) {
      throw new Error("Invalid pending waiver record.");
    }

    return {
      ...base,
      status: "not-started" as const,
      daysRemaining: null,
      canSubmitClaim: false,
      readyForResolution: false,
    };
  }

  if (
    !record.waiverStartDate ||
    !record.waiverDeadline
  ) {
    throw new Error("Missing waiver window dates.");
  }

  if (
    calculateWaiverDeadline(record.waiverStartDate) !==
      record.waiverDeadline &&
    calculateWaiverDeadline(record.waiverStartDate, false) !==
      record.waiverDeadline
  ) {
    throw new Error("Invalid waiver claim deadline.");
  }

  if (
    record.waiverStartDate < record.designationDate ||
    record.waiverDeadline > record.resolutionDeadline
  ) {
    throw new Error("Waiver window exceeds DFA boundaries.");
  }

  if (currentDate < record.waiverStartDate) {
    throw new Error("Current date precedes waiver placement.");
  }

  if (
    record.resolvedDate !== null ||
    record.acquiringTeamId !== null
  ) {
    throw new Error("Invalid unresolved waiver record.");
  }

  const daysRemaining =
    (
      Date.parse(`${record.waiverDeadline}T00:00:00Z`) -
      Date.parse(`${currentDate}T00:00:00Z`)
    ) / 86400000;

  if (record.status === "cleared-waivers") {
    if (daysRemaining > 0) {
      throw new Error(
        "Player cannot clear waivers before the claim deadline."
      );
    }

    return {
      ...base,
      status: "cleared" as const,
      daysRemaining: 0,
      canSubmitClaim: false,
      readyForResolution: false,
    };
  }

  const claimWindowOpen = daysRemaining > 0;

  return {
    ...base,
    status: claimWindowOpen
      ? "open" as const
      : "closed" as const,
    daysRemaining,
    canSubmitClaim: claimWindowOpen,
    readyForResolution: !claimWindowOpen,
  };
}
