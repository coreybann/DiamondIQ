import type { GMUniverse } from "./universeTypes";
import {
  evaluateOutrightSalaryExposure,
  type GMOutrightContractProtection,
} from "./evaluateOutrightSalaryExposure";

export function buildOutrightSalaryExposureIndex(
  universe: GMUniverse,
  protections: ReadonlyMap<
    number,
    GMOutrightContractProtection
  >
) {
  const salaryRiskByPlayer = new Map<
    number,
    number | null
  >();

  const evaluations = new Map<
    number,
    ReturnType<typeof evaluateOutrightSalaryExposure>
  >();

  const records = (universe.dfaRecords ?? []).filter(
    record =>
      record.status === "pending" ||
      record.status === "on-waivers" ||
      record.status === "cleared-waivers"
  );

  for (const record of records) {
    if (evaluations.has(record.playerId)) {
      throw new Error(
        "Duplicate unresolved DFA salary exposure."
      );
    }

    const players = universe.players.filter(
      player => player.id === record.playerId
    );

    if (
      players.length !== 1 ||
      players[0].organizationId !== record.teamId
    ) {
      throw new Error(
        "Invalid DFA salary exposure ownership."
      );
    }

    const evaluation = evaluateOutrightSalaryExposure(
      players[0],
      protections.get(record.playerId)
    );

    evaluations.set(record.playerId, evaluation);

    salaryRiskByPlayer.set(
      record.playerId,
      evaluation.guaranteedSalaryAtRiskMillions
    );
  }

  const results = [...evaluations.values()];

  return {
    salaryRiskByPlayer,
    evaluations,
    summary: {
      evaluated: results.length,
      noExposure: results.filter(
        entry => entry.status === "no-exposure"
      ).length,
      salaryAtRisk: results.filter(
        entry => entry.status === "salary-at-risk"
      ).length,
      requiresReview: results.filter(
        entry => entry.status === "requires-review"
      ).length,
      ineligible: results.filter(
        entry => entry.status === "ineligible"
      ).length,
    },
  };
}
