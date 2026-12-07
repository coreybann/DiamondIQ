import type { GMUniverse } from "./universeTypes";
import type { GMReleaseWaiverRecord } from "./releaseWaiverTypes";

export function clearReleaseWaivers(
  universe: GMUniverse,
  releaseRecordId: string
): GMUniverse {
  const releaseRecords =
    universe.releaseWaiverRecords ?? [];

  const matches = releaseRecords.filter(
    entry => entry.id === releaseRecordId
  );

  if (matches.length !== 1) {
    throw new Error(
      "Missing or duplicate release waiver record."
    );
  }

  const release = matches[0];

  if (release.status !== "on-release-waivers") {
    throw new Error(
      "Only active release waivers can be cleared."
    );
  }

  const dfaMatches = (universe.dfaRecords ?? []).filter(
    entry => entry.id === release.dfaRecordId
  );

  if (dfaMatches.length !== 1) {
    throw new Error("Missing or duplicate linked DFA record.");
  }

  const dfa = dfaMatches[0];

  if (
    dfa.status !== "on-release-waivers" ||
    dfa.playerId !== release.playerId ||
    dfa.teamId !== release.originatingTeamId ||
    dfa.resolvedDate !== null ||
    dfa.acquiringTeamId !== null
  ) {
    throw new Error("Inconsistent linked DFA record.");
  }

  const team = universe.teams.find(
    entry => entry.id === release.originatingTeamId
  );

  const player = universe.players.find(
    entry => entry.id === release.playerId
  );

  if (!team || !player) {
    throw new Error("Release organization or player not found.");
  }

  if (
    player.organizationId !== team.id ||
    !team.playerIds.includes(player.id) ||
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    throw new Error("Invalid release waiver roster status.");
  }

  if (
    release.claimingTeamId !== null ||
    release.playerDecision !== null ||
    release.playerDecisionDate !== null ||
    release.resolvedDate !== null
  ) {
    throw new Error(
      "Release waiver record contains claim or resolution information."
    );
  }

  if (
    releaseRecords.filter(
      entry =>
        entry.playerId === player.id &&
        entry.status !== "claimed" &&
        entry.status !== "released"
    ).length !== 1
  ) {
    throw new Error("Duplicate unresolved release waivers.");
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
    !validDate(release.waiverStartDate) ||
    !validDate(release.waiverDeadline) ||
    !validDate(dfa.designationDate) ||
    !validDate(dfa.resolutionDeadline) ||
    release.waiverStartDate < dfa.designationDate ||
    release.waiverDeadline <= release.waiverStartDate ||
    release.waiverDeadline > dfa.resolutionDeadline
  ) {
    throw new Error("Invalid release waiver calendar.");
  }

  if (universe.currentDate <= release.waiverDeadline) {
    throw new Error(
      "Release waiver claim window has not closed."
    );
  }

  const claims = universe.releaseWaiverClaims ?? [];

  if (
    claims.some(
      claim =>
        claim.releaseWaiverRecordId === releaseRecordId
    )
  ) {
    throw new Error(
      "Release waiver claims require resolution before clearance."
    );
  }

  const updated: GMReleaseWaiverRecord = {
    ...release,
    status: "cleared-release-waivers",
  };

  return {
    ...universe,
    releaseWaiverRecords: releaseRecords.map(entry =>
      entry.id === releaseRecordId
        ? updated
        : entry
    ),
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [team.id],
        playerIds: [player.id],
        description:
          `${player.name} cleared unconditional release waivers.`,
      },
    ],
  };
}
