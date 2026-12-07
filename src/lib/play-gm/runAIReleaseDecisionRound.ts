import type { GMUniverse } from "./universeTypes";
import type { FreeAgentValuation } from "./evaluateFreeAgentValue";
import { calculateWaiverDeadline } from "./calculateWaiverDeadline";
import { evaluateDFAReleaseEligibility } from "./evaluateDFAReleaseEligibility";
import { placeDFAPlayerOnReleaseWaivers } from "./placeDFAPlayerOnReleaseWaivers";
import { recordReleaseWaiverPlayerDecision } from "./recordReleaseWaiverPlayerDecision";

export function runAIReleaseDecisionRound(
  universe: GMUniverse,
  humanTeamId: number,
  valuations: readonly FreeAgentValuation[] = [],
  remainingSalaryByRecord: ReadonlyMap<string, number | null> = new Map()
) {
  let current = universe;

  const results: {
    recordId: string;
    status:
      | "placed-on-release-waivers"
      | "accepted-assignment"
      | "rejected-assignment"
      | "execution-error";
    reason: string | null;
  }[] = [];

  const market = new Map(
    valuations.map(entry => [entry.playerId, entry])
  );

  // Resolve existing player decisions independently of
  // whether either organization is human-controlled.
  for (const record of universe.releaseWaiverRecords ?? []) {
    if (
      record.status !== "awaiting-player-decision" ||
      record.playerDecision !== "pending"
    ) {
      continue;
    }

    try {
      const valuation = market.get(record.playerId);
      const remaining = remainingSalaryByRecord.get(record.id);

      const marketSalary =
        valuation?.marketContract.aavMillions ?? null;

      // Provisional player behavior:
      // reject only when no remaining guaranteed salary
      // is at risk and a meaningful market exists.
      const reject =
      (
        !record.playerDecisionDeadline ||
        current.currentDate <= record.playerDecisionDeadline
      ) &&
      remaining === 0 &&
        marketSalary !== null &&
        Number.isFinite(marketSalary) &&
        marketSalary >= 2 &&
        valuation?.projectedWar !== null &&
        valuation?.projectedWar !== undefined &&
        valuation.projectedWar >= 1;

      current = recordReleaseWaiverPlayerDecision(
        current,
        record.id,
        reject ? "rejected" : "accepted"
      );

      results.push({
        recordId: record.id,
        status: reject
          ? "rejected-assignment"
          : "accepted-assignment",
        reason: null,
      });
    } catch (error) {
      results.push({
        recordId: record.id,
        status: "execution-error",
        reason: error instanceof Error
          ? error.message
          : String(error),
      });
    }
  }

  // AI organizations may release players who have
  // cleared outright waivers and have low projected value.
  for (const record of current.dfaRecords ?? []) {
    if (
      record.teamId === humanTeamId ||
      record.status !== "cleared-waivers"
    ) {
      continue;
    }

    const valuation = market.get(record.playerId);

    if (
      !valuation ||
      valuation.projectedWar === null ||
      !Number.isFinite(valuation.projectedWar) ||
      valuation.projectedWar > 0
    ) {
      continue;
    }

    try {
      const eligibility = evaluateDFAReleaseEligibility(
        current,
        record.teamId,
        record.id
      );

      if (!eligibility.eligible) continue;

      // Reuse the existing provisional waiver calendar.
      const deadline = calculateWaiverDeadline(
        current.currentDate
      );

      // Leave enough time for clearance after the deadline.
      if (deadline >= record.resolutionDeadline) continue;

      current = placeDFAPlayerOnReleaseWaivers(
        current,
        record.teamId,
        record.id,
        deadline
      );

      results.push({
        recordId: record.id,
        status: "placed-on-release-waivers",
        reason: null,
      });
    } catch (error) {
      results.push({
        recordId: record.id,
        status: "execution-error",
        reason: error instanceof Error
          ? error.message
          : String(error),
      });
    }
  }

  return {
    universe: current,
    results,
    summary: {
      placed: results.filter(
        r => r.status === "placed-on-release-waivers"
      ).length,
      accepted: results.filter(
        r => r.status === "accepted-assignment"
      ).length,
      rejected: results.filter(
        r => r.status === "rejected-assignment"
      ).length,
      executionErrors: results.filter(
        r => r.status === "execution-error"
      ).length,
    },
  };
}
