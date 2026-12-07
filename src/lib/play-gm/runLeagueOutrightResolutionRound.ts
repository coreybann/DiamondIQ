import type {
  GMOutrightContractProtection,
} from "./evaluateOutrightSalaryExposure";
import type { GMUniverse } from "./universeTypes";
import type {
  AIOutrightDecisionContext,
} from "./evaluateAIOutrightPlayerDecision";
import {
  resolveAIOutrightPlayerDecision,
} from "./resolveAIOutrightPlayerDecision";

export type OutrightDecisionContextProvider = (
  universe: GMUniverse,
  playerId: number,
  teamId: number
) => AIOutrightDecisionContext;

export function runLeagueOutrightResolutionRound(
  universe: GMUniverse,
  contextProvider: OutrightDecisionContextProvider,
  protections: ReadonlyMap<
    number,
    GMOutrightContractProtection
  > = new Map(),
  payrollInclusionByPlayer: ReadonlyMap<
    number,
    number | null
  > = new Map(),
  humanTeamId?: number
) {
  if (
    humanTeamId !== undefined &&
    universe.teams.filter(
      team => team.id === humanTeamId
    ).length !== 1
  ) {
    throw new Error("Invalid human-controlled team.");
  }

  const records = universe.dfaRecords ?? [];

  if (
    new Set(records.map(record => record.id)).size !==
    records.length
  ) {
    throw new Error("Duplicate DFA record identifiers.");
  }

  const pending = records
    .filter(record => record.status === "cleared-waivers")
    .sort(
      (a, b) =>
        a.resolutionDeadline.localeCompare(
          b.resolutionDeadline
        ) ||
        a.designationDate.localeCompare(
          b.designationDate
        ) ||
        a.teamId - b.teamId ||
        a.playerId - b.playerId ||
        a.id.localeCompare(b.id)
    );

  let current = universe;

  const results: {
    recordId: string;
    playerId: number;
    teamId: number;
    status:
      | "outrighted"
      | "elected-free-agency"
      | "consent-refused"
      | "requires-review"
      | "deadline-expired"
      | "awaiting-gm-action"
      | "execution-error";
    executed: boolean;
    reason: string;
  }[] = [];

  for (const record of pending) {
    const base = {
      recordId: record.id,
      playerId: record.playerId,
      teamId: record.teamId,
    };

    if (current.currentDate > record.resolutionDeadline) {
      results.push({
        ...base,
        status: "deadline-expired",
        executed: false,
        reason: "DFA resolution deadline has passed.",
      });

      continue;
    }

    if (record.teamId === humanTeamId) {
      results.push({
        ...base,
        status: "awaiting-gm-action",
        executed: false,
        reason: "Awaiting human GM resolution decision.",
      });

      continue;
    }

    try {
      const context = contextProvider(
        current,
        record.playerId,
        record.teamId
      );

      const resolution = resolveAIOutrightPlayerDecision(
        current,
        record.id,
        context,
        protections.get(record.playerId),
        payrollInclusionByPlayer.get(record.playerId) ?? null
      );

      if (resolution.executed) {
        current = resolution.universe;
      }

      results.push({
        ...base,
        status: resolution.status,
        executed: resolution.executed,
        reason: resolution.decision.reason,
      });
    } catch (error) {
      results.push({
        ...base,
        status: "execution-error",
        executed: false,
        reason:
          error instanceof Error
            ? error.message
            : String(error),
      });
    }
  }

  return {
    universe: current,
    results,
    summary: {
      evaluated: results.length,
      outrighted: results.filter(
        result => result.status === "outrighted"
      ).length,
      electedFreeAgency: results.filter(
        result => result.status === "elected-free-agency"
      ).length,
      consentRefused: results.filter(
        result => result.status === "consent-refused"
      ).length,
      requiresReview: results.filter(
        result => result.status === "requires-review"
      ).length,
      deadlineExpired: results.filter(
        result => result.status === "deadline-expired"
      ).length,
      awaitingGMAction: results.filter(
        result => result.status === "awaiting-gm-action"
      ).length,
      executionErrors: results.filter(
        result => result.status === "execution-error"
      ).length,
      executed: results.filter(
        result => result.executed
      ).length,
    },
  };
}
