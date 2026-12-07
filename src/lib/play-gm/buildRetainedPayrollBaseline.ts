import type { GMUniverse } from "./universeTypes";
import type {
  GMRetainedPayrollBaseline,
} from "./evaluateRetainedPayrollReconciliation";

export function buildRetainedPayrollBaseline(
  universe: GMUniverse,
  teamId: number
): GMRetainedPayrollBaseline {
  const teams = universe.teams.filter(
    team => team.id === teamId
  );

  if (teams.length !== 1) {
    throw new Error("Invalid payroll baseline team.");
  }

  const team = teams[0];

  if (
    !Number.isFinite(team.payrollMillions) ||
    team.payrollMillions < 0
  ) {
    throw new Error("Invalid team payroll balance.");
  }

  const obligations = (
    universe.retainedSalaryObligations ?? []
  ).filter(obligation => obligation.teamId === teamId);

  const ids = new Set<string>();
  const sources = new Set<string>();

  let includedSalary = 0;
  let complete = true;

  for (const obligation of obligations) {
    const sourceKey =
      `${obligation.source}:${obligation.sourceRecordId}:${obligation.playerId}`;

    if (
      ids.has(obligation.id) ||
      sources.has(sourceKey)
    ) {
      throw new Error("Duplicate payroll baseline obligation.");
    }

    ids.add(obligation.id);
    sources.add(sourceKey);

    if (obligation.season > universe.season) {
      continue;
    }

    if (obligation.season < universe.season) {
      complete = false;
      continue;
    }

    const included =
      obligation.payrollIncludedSalaryMillions;

    if (included === undefined || included === null) {
      complete = false;
      continue;
    }

    if (!Number.isFinite(included) || included < 0) {
      throw new Error("Invalid included obligation salary.");
    }

    includedSalary += included;
  }

  if (includedSalary > team.payrollMillions + 0.000001) {
    throw new Error(
      "Included obligation salary exceeds team payroll."
    );
  }

  return {
    season: universe.season,
    payrollMillions: team.payrollMillions,
    includedRetainedSalaryMillions: complete
      ? Number(includedSalary.toFixed(6))
      : null,
  };
}
