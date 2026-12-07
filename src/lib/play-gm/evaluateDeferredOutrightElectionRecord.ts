import type { GMUniverse } from "./universeTypes";

export function evaluateDeferredOutrightElectionRecord(
  universe: GMUniverse,
  playerId: number
) {
  const players = universe.players.filter(
    player => player.id === playerId
  );

  if (players.length !== 1) {
    throw new Error("Invalid deferred election player.");
  }

  const player = players[0];

  const election =
    player.assignmentRights?.deferredOutrightElection;

  const base = {
    playerId,
    teamId: election?.teamId ?? null,
    recordId: election?.dfaRecordId ?? null,
    assignmentDate: election?.assignmentDate ?? null,
  };

  if (!election) {
    return {
      ...base,
      status: "no-election" as const,
      validPendingElection: false,
    };
  }

  if (election.status !== "pending") {
    return {
      ...base,
      status: election.status,
      validPendingElection: false,
    };
  }

  const records = (universe.dfaRecords ?? []).filter(
    record => record.id === election.dfaRecordId
  );

  if (records.length !== 1) {
    throw new Error("Invalid deferred election DFA record.");
  }

  const record = records[0];

  if (
    record.playerId !== playerId ||
    record.teamId !== election.teamId ||
    record.status !== "outrighted" ||
    record.resolvedDate !== election.assignmentDate
  ) {
    throw new Error("Deferred election assignment mismatch.");
  }

  if (election.assignmentDate > universe.currentDate) {
    throw new Error("Deferred election assignment is in the future.");
  }

  const teams = universe.teams.filter(
    team => team.id === election.teamId
  );

  if (teams.length !== 1) {
    throw new Error("Invalid deferred election organization.");
  }

  if (player.organizationId !== election.teamId) {
    return {
      ...base,
      status: "ownership-changed" as const,
      validPendingElection: false,
    };
  }

  if (
    teams[0].playerIds.filter(
      id => id === playerId
    ).length !== 1 ||
    universe.teams.some(
      team =>
        team.id !== election.teamId &&
        team.playerIds.includes(playerId)
    )
  ) {
    throw new Error("Invalid deferred election roster ownership.");
  }

  if (
    player.rosterStatus !== "minor-league" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    return {
      ...base,
      status: "roster-changed" as const,
      validPendingElection: false,
    };
  }

  return {
    ...base,
    status: "pending" as const,
    validPendingElection: true,
  };
}
