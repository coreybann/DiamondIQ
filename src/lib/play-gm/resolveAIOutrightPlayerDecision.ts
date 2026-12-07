import {
  executeFinancialOutrightElection,
} from "./executeFinancialOutrightElection";
import type {
  GMOutrightContractProtection,
} from "./evaluateOutrightSalaryExposure";
import type { GMUniverse } from "./universeTypes";
import {
  evaluateAIOutrightPlayerDecision,
  type AIOutrightDecisionContext,
} from "./evaluateAIOutrightPlayerDecision";
import {
  outrightPlayerAssignment,
} from "./outrightPlayerAssignment";

export function resolveAIOutrightPlayerDecision(
  universe: GMUniverse,
  recordId: string,
  context: AIOutrightDecisionContext,
  protection?: GMOutrightContractProtection,
  payrollIncludedSalaryMillions: number | null = null
) {
  const matches = (universe.dfaRecords ?? []).filter(
    record => record.id === recordId
  );

  if (matches.length !== 1) {
    throw new Error("Invalid DFA record.");
  }

  const record = matches[0];

  if (record.status !== "cleared-waivers") {
    throw new Error(
      "Player must clear waivers before decision resolution."
    );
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

  const players = universe.players.filter(
    player => player.id === record.playerId
  );

  const teams = universe.teams.filter(
    team => team.id === record.teamId
  );

  if (players.length !== 1 || teams.length !== 1) {
    throw new Error("Invalid outright decision ownership.");
  }

  const player = players[0];
  const team = teams[0];

  if (
    player.organizationId !== team.id ||
    team.playerIds.filter(id => id === player.id).length !== 1 ||
    universe.teams.some(
      other =>
        other.id !== team.id &&
        other.playerIds.includes(player.id)
    )
  ) {
    throw new Error("Invalid outright decision ownership.");
  }

  if (
    player.rosterStatus !== "designated-for-assignment" ||
    player.onFortyMan ||
    player.onActiveRoster
  ) {
    throw new Error("Invalid outright decision roster status.");
  }

  const decision = evaluateAIOutrightPlayerDecision(
    player,
    context
  );

  const base = {
    recordId,
    playerId: player.id,
    teamId: team.id,
    decision,
  };

  if (decision.requiresReview || decision.decision === null) {
    return {
      ...base,
      universe,
      status: "requires-review" as const,
      executed: false,
    };
  }

  if (decision.decision === "refuse-consent") {
    return {
      ...base,
      universe,
      status: "consent-refused" as const,
      executed: false,
    };
  }

  if (decision.decision === "elect-free-agency") {
    const updated = executeFinancialOutrightElection(
      universe,
      team.id,
      recordId,
      protection,
      payrollIncludedSalaryMillions
    );

    return {
      ...base,
      universe: updated,
      status: "elected-free-agency" as const,
      executed: true,
    };
  }

  const updated = outrightPlayerAssignment(
    universe,
    team.id,
    recordId,
    {
      playerId: player.id,
      dfaRecordId: recordId,
      decision: "accept-assignment",
      decisionDate: universe.currentDate,
      writtenConsent: decision.writtenConsent,
    }
  );

  return {
    ...base,
    universe: updated,
    status: "outrighted" as const,
    executed: true,
  };
}
