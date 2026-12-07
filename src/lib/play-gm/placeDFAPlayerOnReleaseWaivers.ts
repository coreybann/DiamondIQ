import { hasActiveRuleFiveRestriction } from "./processRuleFiveRosterObligations";
import type { GMUniverse } from "./universeTypes";
import type { GMReleaseWaiverRecord } from "./releaseWaiverTypes";
import { evaluateDFAReleaseEligibility } from "./evaluateDFAReleaseEligibility";

export function placeDFAPlayerOnReleaseWaivers(
  universe: GMUniverse,
  teamId: number,
  recordId: string,
  waiverDeadline: string
): GMUniverse {

  const ruleFiveDFARecord =
    universe.dfaRecords?.find(
      entry => entry.id === recordId
    );

  if (
    ruleFiveDFARecord &&
    hasActiveRuleFiveRestriction(
      universe,
      ruleFiveDFARecord.playerId
    )
  ) {
    throw new Error(
      "Resolve Rule 5 waiver and original organization return rights first."
    );
  }

  const eligibility = evaluateDFAReleaseEligibility(
    universe,
    teamId,
    recordId
  );

  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }

  const records = universe.dfaRecords ?? [];
  const record = records.find(
    entry => entry.id === recordId
  )!;

  const team = universe.teams.find(
    entry => entry.id === teamId
  )!;

  const player = universe.players.find(
    entry => entry.id === record.playerId
  )!;

  const releaseRecords =
    universe.releaseWaiverRecords ?? [];

  if (
    releaseRecords.some(
      entry =>
        entry.dfaRecordId === recordId ||
        (
          entry.playerId === player.id &&
          entry.status !== "claimed" &&
          entry.status !== "released"
        )
    )
  ) {
    throw new Error(
      "Duplicate or unresolved release waiver record."
    );
  }

  const timestamp = Date.parse(
    waiverDeadline + "T00:00:00Z"
  );

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(waiverDeadline) ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !==
      waiverDeadline
  ) {
    throw new Error("Invalid release waiver deadline.");
  }

  if (waiverDeadline <= universe.currentDate) {
    throw new Error(
      "Release waiver deadline must follow placement."
    );
  }

  if (waiverDeadline > record.resolutionDeadline) {
    throw new Error(
      "Release waiver timing exceeds DFA resolution deadline."
    );
  }

  const releaseRecord: GMReleaseWaiverRecord = {
    id: crypto.randomUUID(),
    dfaRecordId: recordId,
    playerId: player.id,
    originatingTeamId: teamId,
    status: "on-release-waivers",
    waiverStartDate: universe.currentDate,
    waiverDeadline,
    claimingTeamId: null,
    playerDecision: null,
    playerDecisionDate: null,
    resolvedDate: null,
  };

  return {
    ...universe,
    dfaRecords: records.map(entry =>
      entry.id === recordId
        ? {
            ...entry,
            status: "on-release-waivers" as const,
          }
        : entry
    ),
    releaseWaiverRecords: [
      ...releaseRecords,
      releaseRecord,
    ],
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [player.id],
        description:
          `${team.name} placed ${player.name} on unconditional release waivers.`,
      },
    ],
  };
}
