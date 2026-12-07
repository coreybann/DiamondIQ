import { hasActiveRuleFiveRestriction } from "./processRuleFiveRosterObligations";
import {
  validateOutrightPlayerDecision,
} from "./validateOutrightPlayerDecision";
import type { GMUniverse } from "./universeTypes";
import {
  evaluateOutrightAssignmentRights,
} from "./evaluateOutrightAssignmentRights";

export function outrightPlayerAssignment(
  universe: GMUniverse,
  teamId: number,
  recordId: string,
  acceptedDecision?: {
    playerId: number;
    dfaRecordId: string;
    decision: "accept-assignment";
    decisionDate: string;
    writtenConsent: boolean;
  }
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

  const records = universe.dfaRecords ?? [];

  const matches = records.filter(
    record => record.id === recordId
  );

  if (matches.length !== 1) {
    throw new Error("Invalid DFA record.");
  }

  const record = matches[0];

  if (record.teamId !== teamId) {
    throw new Error("Team does not own this DFA record.");
  }

  if (record.status !== "cleared-waivers") {
    throw new Error("Player must clear waivers before outright assignment.");
  }

  if (universe.currentDate > record.resolutionDeadline) {
    throw new Error("DFA resolution deadline has passed.");
  }

  if (
    !record.waiverDeadline ||
    universe.currentDate < record.waiverDeadline ||
    record.resolvedDate !== null ||
    record.acquiringTeamId !== null
  ) {
    throw new Error("Invalid cleared-waiver record.");
  }

  const teams = universe.teams.filter(
    team => team.id === teamId
  );

  const players = universe.players.filter(
    player => player.id === record.playerId
  );

  if (teams.length !== 1 || players.length !== 1) {
    throw new Error("Invalid outright assignment ownership.");
  }

  const team = teams[0];
  const player = players[0];

  if (
    player.organizationId !== teamId ||
    team.playerIds.filter(id => id === player.id).length !== 1 ||
    universe.teams.some(
      other =>
        other.id !== teamId &&
        other.playerIds.includes(player.id)
    )
  ) {
    throw new Error("Invalid outright assignment ownership.");
  }

  if (
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    throw new Error("Invalid player roster status.");
  }

  if (
    records.some(
      other =>
        other.id !== recordId &&
        other.playerId === player.id &&
        ["pending", "on-waivers", "cleared-waivers"].includes(
          other.status
        )
    )
  ) {
    throw new Error("Conflicting unresolved DFA record.");
  }

  if (
    (universe.waiverClaims ?? []).some(
      claim =>
        claim.dfaRecordId === recordId &&
        ["pending", "awarded"].includes(claim.status)
    )
  ) {
    throw new Error("Unresolved or awarded waiver claim.");
  }

  const rights = evaluateOutrightAssignmentRights(player);

  if (rights.requiresReview) {
    throw new Error("Assignment rights require review.");
  }

  let retainsDeferredElection = false;

  if (acceptedDecision) {
    if (
      acceptedDecision.playerId !== player.id ||
      acceptedDecision.dfaRecordId !== recordId ||
      acceptedDecision.decision !== "accept-assignment" ||
      acceptedDecision.decisionDate !== universe.currentDate ||
      typeof acceptedDecision.writtenConsent !== "boolean"
    ) {
      throw new Error("Invalid accepted outright decision.");
    }

    const decision = validateOutrightPlayerDecision(
      player,
      acceptedDecision.decision
    );

    if (!decision.valid || decision.requiresReview) {
      throw new Error("Player assignment acceptance is invalid.");
    }

    if (
      rights.requiresConsent &&
      !acceptedDecision.writtenConsent
    ) {
      throw new Error("Written player consent is required.");
    }

    retainsDeferredElection =
      decision.retainsDeferredElection;
  } else {
    if (rights.requiresConsent) {
      throw new Error("Player consent is required.");
    }

    if (rights.canElectFreeAgency) {
      throw new Error("Player free-agency election is required.");
    }

    if (!rights.canAssignWithoutConsentOrElection) {
      throw new Error("Outright assignment is not authorized.");
    }
  }

  const assignmentRights = player.assignmentRights;

  if (
    !assignmentRights ||
    assignmentRights.previousCareerOutrights === null
  ) {
    throw new Error("Missing verified outright history.");
  }

  const nextOutrightCount =
    assignmentRights.previousCareerOutrights + 1;

  if (!Number.isSafeInteger(nextOutrightCount)) {
    throw new Error("Invalid career outright count.");
  }

  return {
    ...universe,

    players: universe.players.map(entry =>
      entry.id === player.id
        ? {
            ...entry,
            rosterStatus: "minor-league",
            onFortyMan: false,
            onActiveRoster: false,
            assignmentRights: {
              ...assignmentRights,
              previousCareerOutrights: nextOutrightCount,
              ...(retainsDeferredElection
                ? {
                    deferredOutrightElection: {
                      dfaRecordId: recordId,
                      teamId,
                      assignmentDate: universe.currentDate,
                      status: "pending" as const,
                    },
                  }
                : {}),
            },
          }
        : entry
    ),

    dfaRecords: records.map(entry =>
      entry.id === recordId
        ? {
            ...entry,
            status: "outrighted",
            resolvedDate: universe.currentDate,
          }
        : entry
    ),

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [teamId],
        playerIds: [player.id],
        description:
          `${team.name} outrighted ${player.name} ` +
          "to the minor leagues after clearing waivers.",
      },
    ],
  };
}
