import type { GMUniverse } from "./universeTypes";
import { loadFreeAgentCandidates } from "./loadFreeAgentCandidates";

export function repairFreeAgentEligibility(
  universe: GMUniverse,
  season: number,
  referenceDate: string
): {
  universe: GMUniverse;
  repairedCount: number;
} {
  const updated = structuredClone(universe);

  // Legacy eligibility repair applies only to the 2027 offseason.
  if (
    season !== 2027 ||
    universe.season !== 2027 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
  ) {
    return {
      universe: updated,
      repairedCount: 0,
    };
  }

  const { candidates } = loadFreeAgentCandidates(
    season,
    referenceDate
  );

  const verified = new Map(
    candidates.map((candidate) => [
      candidate.playerId,
      candidate,
    ])
  );

  let repairedCount = 0;

  for (const candidate of updated.freeAgentCandidates ?? []) {
    if (candidate.availability !== "unresolved") {
      continue;
    }

    const evidence = verified.get(candidate.playerId);

    if (
      !evidence ||
      (
        evidence.availability !== "reported-signed" &&
        !evidence.evidence.some(
          (entry) => entry.type === "mlbpa-free-agent"
        )
      )
    ) {
      continue;
    }

    const player = updated.players.find(
      (entry) => entry.id === candidate.playerId
    );

    if (
      !player ||
      player.organizationId !== null ||
      player.rosterStatus !== "free-agent" ||
      player.onFortyMan ||
      player.onActiveRoster ||
      updated.teams.some((team) =>
        team.playerIds.includes(player.id)
      )
    ) {
      continue;
    }

    candidate.availability =
      evidence.availability === "reported-signed"
        ? "reported-signed"
        : "available";

    candidate.reportedSigningTeam =
      evidence.reportedSigningTeam;

    for (const entry of evidence.evidence) {
      if (!candidate.evidence.some(
        (existing) =>
          existing.type === entry.type &&
          existing.date === entry.date &&
          existing.source === entry.source
      )) {
        candidate.evidence.push(entry);
      }
    }

    repairedCount++;
  }

  return {
    universe: updated,
    repairedCount,
  };
}
