import type { GMPlayer } from "./universeTypes";
import {
  evaluateOutrightSalaryExposure,
  type GMOutrightContractProtection,
} from "./evaluateOutrightSalaryExposure";

export function evaluateOutrightRetainedSalary(
  player: GMPlayer,
  protection?: GMOutrightContractProtection
) {
  const exposure = evaluateOutrightSalaryExposure(
    player,
    protection
  );

  const base = {
    playerId: player.id,
    eligible: exposure.eligible,
    remainingGuaranteedSalaryMillions:
      exposure.remainingGuaranteedSalaryMillions,
    forfeitedSalaryMillions:
      exposure.guaranteedSalaryAtRiskMillions,
  };

  if (!exposure.eligible) {
    return {
      ...base,
      retainedSalaryMillions: null,
      status: exposure.status === "requires-review"
        ? "requires-review" as const
        : "ineligible" as const,
    };
  }

  if (
    exposure.remainingGuaranteedSalaryMillions === null ||
    exposure.guaranteedSalaryAtRiskMillions === null
  ) {
    return {
      ...base,
      retainedSalaryMillions: null,
      status: "requires-review" as const,
    };
  }

  const retained = Number(
    (
      exposure.remainingGuaranteedSalaryMillions -
      exposure.guaranteedSalaryAtRiskMillions
    ).toFixed(6)
  );

  return {
    ...base,
    retainedSalaryMillions: retained,
    status: retained > 0
      ? "retained" as const
      : "no-obligation" as const,
  };
}
