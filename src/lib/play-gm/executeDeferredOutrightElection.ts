import {
  validateDeferredElectionConfirmation,
  type GMDeferredElectionConfirmation,
} from "./validateDeferredElectionConfirmation";
import type { GMUniverse } from "./universeTypes";
import {
  evaluateDeferredOutrightElectionWindow,
  type GMDeferredElectionCalendar,
} from "./evaluateDeferredOutrightElectionWindow";
import {
  createRetainedSalaryObligation,
} from "./createRetainedSalaryObligation";

export function executeDeferredOutrightElection(
  universe: GMUniverse,
  playerId: number,
  calendar: GMDeferredElectionCalendar,
  confirmation?: GMDeferredElectionConfirmation
): GMUniverse {
  const election = evaluateDeferredOutrightElectionWindow(
    universe,
    playerId,
    calendar
  );

  if (!election.canElect) {
    throw new Error("Deferred election is not available.");
  }

  const approval =
    validateDeferredElectionConfirmation(confirmation);

  if (!approval.valid) {
    throw new Error(
      approval.reason ?? "Deferred election confirmation required."
    );
  }

  const player = universe.players.find(
    entry => entry.id === playerId
  )!;

  const team = universe.teams.find(
    entry => entry.id === election.teamId
  )!;

  const recordId = election.recordId!;

  if (
    (universe.dfaRecords ?? []).some(
      record =>
        record.playerId === playerId &&
        ["pending", "on-waivers", "cleared-waivers"]
          .includes(record.status)
    )
  ) {
    throw new Error("Player has an unresolved DFA transaction.");
  }

  if (
    (universe.retainedSalaryObligations ?? []).some(
      obligation =>
        obligation.source === "outright-election" &&
        obligation.sourceRecordId === recordId
    )
  ) {
    throw new Error("Deferred election obligation already exists.");
  }

  const obligation = createRetainedSalaryObligation({
    teamId: team.id,
    playerId,
    sourceRecordId: recordId,
    source: "outright-election",
    season: universe.season,
    createdDate: universe.currentDate,
    annualSalaryMillions: player.salaryMillions,
    retainedSalaryMillions: null,
    payrollIncludedSalaryMillions: null,
  });

  return {
    ...universe,
    players: universe.players.map(entry =>
      entry.id === playerId
        ? {
            ...entry,
            organizationId: null,
            rosterStatus: "free-agent",
            onFortyMan: false,
            onActiveRoster: false,
            salaryMillions: null,
            salaryType: "unknown",
            contractStatus: "Free agent",
            assignmentRights: {
              ...player.assignmentRights!,
              deferredOutrightElection: {
                ...player.assignmentRights!
                  .deferredOutrightElection!,
                status: "exercised",
              },
            },
          }
        : entry
    ),
    teams: universe.teams.map(entry =>
      entry.id === team.id
        ? {
            ...entry,
            playerIds: entry.playerIds.filter(
              id => id !== playerId
            ),
            payrollKnown: false,
          }
        : entry
    ),
    freeAgentCandidates: [
      ...(universe.freeAgentCandidates ?? []).filter(
        candidate => candidate.playerId !== playerId
      ),
      {
        playerId,
        name: player.name,
        formerTeam: team.abbreviation,
        reportedSigningTeam: null,
        availability: "available",
        evidence: [],
      },
    ],
    retainedSalaryObligations: [
      ...(universe.retainedSalaryObligations ?? []),
      obligation,
    ],
    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "release",
        teamIds: [team.id],
        playerIds: [playerId],
        description:
          `${player.name} exercised deferred free agency ` +
          `following an outright assignment by ${team.name}.`,
      },
    ],
  };
}
