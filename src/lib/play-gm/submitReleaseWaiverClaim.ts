import type { GMUniverse } from "./universeTypes";
import type { GMReleaseWaiverClaim } from "./releaseWaiverTypes";
import { validateReleaseWaiverClaim } from "./validateReleaseWaiverClaim";

export function submitReleaseWaiverClaim(
  universe: GMUniverse,
  releaseRecordId: string,
  claimingTeamId: number
): GMUniverse {
  const validation = validateReleaseWaiverClaim(
    universe,
    releaseRecordId,
    claimingTeamId
  );

  if (!validation.valid) {
    throw new Error(
      validation.reason ?? "Invalid release waiver claim."
    );
  }

  const record = universe.releaseWaiverRecords!.find(
    entry => entry.id === releaseRecordId
  )!;

  const team = universe.teams.find(
    entry => entry.id === claimingTeamId
  )!;

  const player = universe.players.find(
    entry => entry.id === record.playerId
  )!;

  const claim: GMReleaseWaiverClaim = {
    id: crypto.randomUUID(),
    releaseWaiverRecordId: releaseRecordId,
    playerId: player.id,
    originatingTeamId: record.originatingTeamId,
    claimingTeamId,
    claimDate: universe.currentDate,
    status: "pending",
    resolvedDate: null,
  };

  return {
    ...universe,
    releaseWaiverClaims: [
      ...(universe.releaseWaiverClaims ?? []),
      claim,
    ],
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [
          claimingTeamId,
          record.originatingTeamId,
        ],
        playerIds: [player.id],
        description:
          `${team.name} submitted an unconditional release waiver claim for ${player.name}.`,
      },
    ],
  };
}
