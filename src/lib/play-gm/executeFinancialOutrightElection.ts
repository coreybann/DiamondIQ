import type { GMUniverse } from "./universeTypes";
import {
  executeOutrightFreeAgencyElection,
} from "./executeOutrightFreeAgencyElection";
import {
  evaluateOutrightRetainedSalary,
} from "./evaluateOutrightRetainedSalary";
import type {
  GMOutrightContractProtection,
} from "./evaluateOutrightSalaryExposure";
import {
  applyOutrightRetainedSalaryEvaluation,
} from "./applyOutrightRetainedSalaryEvaluation";

export function executeFinancialOutrightElection(
  universe: GMUniverse,
  teamId: number,
  recordId: string,
  protection?: GMOutrightContractProtection,
  payrollIncludedSalaryMillions: number | null = null
): GMUniverse {
  if (
    payrollIncludedSalaryMillions !== null &&
    (
      !Number.isFinite(payrollIncludedSalaryMillions) ||
      payrollIncludedSalaryMillions < 0
    )
  ) {
    throw new Error("Invalid election payroll inclusion.");
  }
  const records = (universe.dfaRecords ?? []).filter(
    record => record.id === recordId
  );

  if (
    records.length !== 1 ||
    records[0].teamId !== teamId
  ) {
    throw new Error("Invalid financial outright record.");
  }

  const players = universe.players.filter(
    player => player.id === records[0].playerId
  );

  if (players.length !== 1) {
    throw new Error("Invalid financial outright player.");
  }

  const evaluation = evaluateOutrightRetainedSalary(
    players[0],
    protection
  );

  const updated = executeOutrightFreeAgencyElection(
    universe,
    teamId,
    recordId
  );

  const obligations =
    updated.retainedSalaryObligations ?? [];

  const matching = obligations.filter(
    obligation =>
      obligation.source === "outright-election" &&
      obligation.sourceRecordId === recordId &&
      obligation.teamId === teamId &&
      obligation.playerId === players[0].id
  );

  if (matching.length !== 1) {
    throw new Error(
      "Expected exactly one outright salary obligation."
    );
  }

  const team = universe.teams.find(
    entry => entry.id === teamId
  )!;

  if (
    payrollIncludedSalaryMillions !== null &&
    payrollIncludedSalaryMillions > team.payrollMillions
  ) {
    throw new Error(
      "Election payroll inclusion exceeds team payroll."
    );
  }

  const evaluatedObligation = {
    ...applyOutrightRetainedSalaryEvaluation(
      matching[0],
      evaluation
    ),
    payrollIncludedSalaryMillions,
  };

  return {
    ...updated,
    retainedSalaryObligations: obligations.map(
      obligation =>
        obligation.id === evaluatedObligation.id
          ? evaluatedObligation
          : obligation
    ),
  };
}
