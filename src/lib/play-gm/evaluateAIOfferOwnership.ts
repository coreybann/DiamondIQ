import { estimateUnknownPayrollReserve } from "./estimateUnknownPayrollReserve";
import { evaluateContractOwnership } from "./evaluateContractOwnership";
import type { ContractOwnershipInput } from "./evaluateContractOwnership";
import type { GMUniverse } from "./universeTypes";

export function evaluateAIOfferOwnership(
  universe: GMUniverse,
  teamId: number,
  playerId: number,
  input: ContractOwnershipInput
) {
  const team = universe.teams.find(t => t.id === teamId);

  if (!team) {
    throw new Error("AI team not found.");
  }

  const pendingOffers = (universe.contractOffers ?? []).filter(
    offer =>
      offer.teamId === teamId &&
      offer.playerId !== playerId &&
      offer.status === "pending"
  );

  const reservedPayrollMillions = Number(
    pendingOffers.reduce(
      (total, offer) => total + offer.annualSalaryMillions,
      0
    ).toFixed(3)
  );

  if (
    !Number.isFinite(reservedPayrollMillions) ||
    reservedPayrollMillions < 0
  ) {
    throw new Error("Invalid pending contract commitments.");
  }

  const payrollEstimate = team.payrollKnown
    ? null
    : estimateUnknownPayrollReserve(universe, teamId);

  if (
    !Number.isFinite(team.payrollMillions) ||
    team.payrollMillions < 0
  ) {
    throw new Error("Invalid team payroll.");
  }

  const evaluationPayrollMillions = Number(
    (
      Math.max(
        team.payrollMillions,
        payrollEstimate?.knownPayrollMillions ?? 0
      ) +
      (payrollEstimate?.reserveMillions ?? 0)
    ).toFixed(3)
  );

  const adjustedTeam = {
    ...team,
    payrollKnown: true,
    payrollMillions: Number(
      (
        evaluationPayrollMillions + reservedPayrollMillions
      ).toFixed(3)
    ),
  };

  const approval = evaluateContractOwnership(
    adjustedTeam,
    input
  );

  return {
    ...approval,
    playerId,
    existingPayrollMillions: team.payrollMillions,
    evaluationPayrollMillions,
    unknownSalaryReserveMillions:
      payrollEstimate?.reserveMillions ?? 0,
    unknownSalaryCount:
      payrollEstimate?.unknownSalaryCount ?? 0,
    payrollEstimated: !team.payrollKnown,
    financialInformationComplete:
      team.payrollKnown && approval.financialInformationComplete,
    reservedPayrollMillions,
    pendingOfferCount: pendingOffers.length,
    canSubmitOffer: approval.decision === "approved",
  };
}
