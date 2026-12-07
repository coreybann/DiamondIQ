import type { GMUniverse } from "./universeTypes";

export type DFAReleaseEligibilityStatus =
  | "release-waivers-required"
  | "release-waiver-review-required"
  | "ineligible";

export type DFAReleaseEligibility = {
  eligible: boolean;
  status: DFAReleaseEligibilityStatus;
  requiresReleaseWaivers: boolean;
  requiresFinancialReview: boolean;
  reason: string;
};

export function evaluateDFAReleaseEligibility(
  universe: GMUniverse,
  teamId: number,
  recordId: string
): DFAReleaseEligibility {
  function reject(reason: string): DFAReleaseEligibility {
    return {
      eligible: false,
      status: "ineligible",
      requiresReleaseWaivers: false,
      requiresFinancialReview: false,
      reason,
    };
  }

  const records = universe.dfaRecords ?? [];
  const matches = records.filter(
    entry => entry.id === recordId
  );

  if (matches.length !== 1) {
    return reject("Missing or duplicate DFA record.");
  }

  const record = matches[0];

  if (record.teamId !== teamId) {
    return reject("DFA record belongs to another organization.");
  }

  if (
    record.status !== "pending" &&
    record.status !== "cleared-waivers"
  ) {
    return reject("DFA record is not eligible for release consideration.");
  }

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const player = universe.players.find(
    entry => entry.id === record.playerId
  );

  if (!team || !player) {
    return reject("DFA organization or player not found.");
  }

  if (
    player.organizationId !== teamId ||
    !team.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    return reject("Invalid DFA roster status.");
  }

  const unresolved = records.filter(
    entry =>
      entry.playerId === player.id &&
      (
        entry.status === "pending" ||
        entry.status === "on-waivers" ||
        entry.status === "cleared-waivers"
      )
  );

  if (unresolved.length !== 1) {
    return reject("Duplicate unresolved DFA records.");
  }

  if (
    record.resolvedDate !== null ||
    record.acquiringTeamId !== null
  ) {
    return reject("DFA record contains resolution information.");
  }

  if (
    record.status === "pending" &&
    (
      record.waiverStartDate !== null ||
      record.waiverDeadline !== null
    )
  ) {
    return reject("Invalid pending DFA waiver information.");
  }

  function validDate(value: string): boolean {
    const timestamp = Date.parse(value + "T00:00:00Z");

    return (
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(timestamp) &&
      new Date(timestamp).toISOString().slice(0, 10) === value
    );
  }

  if (
    !validDate(universe.currentDate) ||
    !validDate(record.designationDate) ||
    !validDate(record.resolutionDeadline) ||
    record.resolutionDeadline < record.designationDate ||
    universe.currentDate < record.designationDate
  ) {
    return reject("Invalid DFA calendar dates.");
  }

  if (
    record.status === "cleared-waivers" &&
    (
      record.waiverStartDate === null ||
      record.waiverDeadline === null ||
      !validDate(record.waiverStartDate) ||
      !validDate(record.waiverDeadline) ||
      record.waiverStartDate < record.designationDate ||
      record.waiverDeadline < record.waiverStartDate ||
      record.waiverDeadline > universe.currentDate
    )
  ) {
    return reject("Invalid cleared waiver information.");
  }

  if (universe.currentDate > record.resolutionDeadline) {
    return reject("DFA resolution deadline has passed.");
  }

  if (universe.currentDate === record.resolutionDeadline) {
    return {
      eligible: false,
      status: "release-waiver-review-required",
      requiresReleaseWaivers: true,
      requiresFinancialReview: true,
      reason:
        "DFA deadline reached. Release waiver timing requires review.",
    };
  }

  return {
    eligible: true,
    status: "release-waivers-required",
    requiresReleaseWaivers: true,
    requiresFinancialReview: true,
    reason:
      "Player may be considered for unconditional release waivers.",
  };
}
