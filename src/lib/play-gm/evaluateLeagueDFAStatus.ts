import type { GMUniverse } from "./universeTypes";
import { evaluateDFAStatus } from "./evaluateDFAStatus";

export function evaluateLeagueDFAStatus(
  universe: GMUniverse,
  humanTeamId: number
) {
  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Human-controlled organization not found.");
  }

  const records = universe.dfaRecords ?? [];

  const teamMap = new Map(
    universe.teams.map(team => [team.id, team])
  );

  const playerMap = new Map(
    universe.players.map(player => [player.id, player])
  );

  const recordIds = new Set<string>();
  const unresolvedPlayerIds = new Set<number>();

  const evaluations = records.map(record => {
    if (recordIds.has(record.id)) {
      throw new Error("Duplicate DFA record identifier.");
    }

    recordIds.add(record.id);

    const team = teamMap.get(record.teamId);
    const player = playerMap.get(record.playerId);

    if (!team || !player) {
      throw new Error("Invalid DFA record ownership.");
    }

    const evaluation = evaluateDFAStatus(
      record,
      universe.currentDate
    );

    if (evaluation.unresolved) {
      if (unresolvedPlayerIds.has(record.playerId)) {
        throw new Error("Duplicate unresolved player designation.");
      }

      unresolvedPlayerIds.add(record.playerId);

      if (
        player.organizationId !== record.teamId ||
        !team.playerIds.includes(player.id) ||
        player.rosterStatus !== "designated-for-assignment" ||
        player.onFortyMan ||
        player.onActiveRoster
      ) {
        throw new Error("Unresolved DFA roster inconsistency.");
      }
    }

    return {
      ...evaluation,
      playerName: player.name,
      teamName: team.name,
      teamAbbreviation: team.abbreviation,
      humanControlled: team.id === humanTeamId,
      record,
    };
  });

  const unresolved = evaluations
    .filter(entry => entry.unresolved)
    .sort(
      (a, b) =>
        a.daysRemaining - b.daysRemaining ||
        a.teamId - b.teamId ||
        a.playerId - b.playerId
    );

  const resolved = evaluations.filter(
    entry => !entry.unresolved
  );

  const aiDesignations = unresolved.filter(
    entry => !entry.humanControlled
  );

  const humanDesignations = unresolved.filter(
    entry => entry.humanControlled
  );

  const urgent = unresolved.filter(
    entry => entry.approachingDeadline
  );

  const immediateAction = unresolved.filter(
    entry => entry.requiresImmediateAction
  );

  const overdue = unresolved.filter(
    entry => entry.overdue
  );

  return {
    currentDate: universe.currentDate,
    humanTeamId,
    totalRecordCount: records.length,
    unresolvedCount: unresolved.length,
    resolvedCount: resolved.length,
    aiDesignationCount: aiDesignations.length,
    humanDesignationCount: humanDesignations.length,
    urgentCount: urgent.length,
    immediateActionCount: immediateAction.length,
    overdueCount: overdue.length,
    unresolved,
    resolved,
    aiDesignations,
    humanDesignations,
    urgent,
    immediateAction,
    overdue,
    aiActionRequired: immediateAction.filter(
      entry => !entry.humanControlled
    ),
    humanActionRequired: immediateAction.filter(
      entry => entry.humanControlled
    ),
  };
}
