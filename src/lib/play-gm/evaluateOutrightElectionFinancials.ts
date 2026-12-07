import type { GMPlayer } from "./universeTypes";
import {
  validateOutrightPlayerDecision,
} from "./validateOutrightPlayerDecision";

export function evaluateOutrightElectionFinancials(
  player: GMPlayer
) {
  const decision = validateOutrightPlayerDecision(
    player,
    "elect-free-agency"
  );

  const service =
    player.assignmentRights?.majorLeagueServiceDays ?? null;

  const salary = player.salaryMillions;

  if (
    salary !== null &&
    (!Number.isFinite(salary) || salary < 0)
  ) {
    throw new Error("Invalid player salary.");
  }

  const eligible = decision.valid;

  const veteranProtection =
    service === null ? null : service >= 860;

  const financialTreatment =
    !eligible
      ? "ineligible"
      : veteranProtection === null
        ? "requires-review"
        : veteranProtection
          ? "evaluate-retained-obligation"
          : "evaluate-contract-forfeiture";

  return {
    playerId: player.id,
    eligible,
    majorLeagueServiceDays: service,
    veteranProtection,
    currentAnnualSalaryMillions: salary,
    salaryKnown: salary !== null,
    financialTreatment,
    requiresContractReview: eligible,
    canAutomaticallyRemoveSalary: false,
  };
}
