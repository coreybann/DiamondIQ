import type { GMUniverse } from "./universeTypes";
import { evaluateDFAStatus } from "./evaluateDFAStatus";

export function evaluateDFATradeEligibility(
  universe: GMUniverse,
  playerId: number,
  teamId: number
) {
  const reject = (reason: string) => ({
    eligible: false as const,
    recordId: null,
    reason,
  });

  const records = (universe.dfaRecords ?? []).filter(r =>
    r.playerId === playerId &&
    ["pending", "on-waivers", "cleared-waivers",
     "on-release-waivers"].includes(r.status)
  );

  if (records.length !== 1) {
    return reject("Missing or duplicate unresolved DFA record.");
  }

  const record = records[0];

  if (
    record.teamId !== teamId ||
    record.status !== "pending" ||
    record.resolvedDate !== null ||
    record.acquiringTeamId !== null ||
    record.waiverStartDate !== null ||
    record.waiverDeadline !== null
  ) {
    return reject("DFA record is unavailable for trade.");
  }

  const player = universe.players.find(p => p.id === playerId);
  const team = universe.teams.find(t => t.id === teamId);

  if (
    !player ||
    !team ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    return reject("Invalid DFA player ownership or roster status.");
  }

  if ((universe.releaseWaiverRecords ?? []).some(r =>
    r.playerId === playerId &&
    r.status !== "claimed" &&
    r.status !== "released"
  )) {
    return reject("Player has unresolved release waivers.");
  }

  try {
    const status = evaluateDFAStatus(
      record,
      universe.currentDate
    );

    if (status.overdue) {
      return reject("DFA resolution deadline has passed.");
    }
  } catch {
    return reject("Invalid DFA calendar dates.");
  }

  return {
    eligible: true as const,
    recordId: record.id,
    reason: "Pending DFA player is eligible for trade.",
  };
}
