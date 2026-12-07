export type ReleaseWaiverSalaryAllocation = {
  valid: boolean;
  reason: string | null;
  remainingSalaryMillions: number | null;
  originatingRemainingSalaryMillions: number | null;
  acquiringRemainingSalaryMillions: number | null;
  waiverFeeMillions: number | null;
};

export function calculateReleaseWaiverSalaryAllocation(
  remainingSalaryMillions: number | null
): ReleaseWaiverSalaryAllocation {
  const unresolved: ReleaseWaiverSalaryAllocation = {
    valid: false,
    reason: null,
    remainingSalaryMillions: null,
    originatingRemainingSalaryMillions: null,
    acquiringRemainingSalaryMillions: null,
    waiverFeeMillions: null,
  };

  if (remainingSalaryMillions === null) {
    return {
      ...unresolved,
      reason: "Remaining contractual salary obligation is unknown.",
    };
  }

  if (
    !Number.isFinite(remainingSalaryMillions) ||
    remainingSalaryMillions < 0
  ) {
    return {
      ...unresolved,
      reason: "Invalid remaining contractual salary obligation.",
    };
  }

  return {
    valid: true,
    reason: null,
    remainingSalaryMillions,
    originatingRemainingSalaryMillions: 0,
    acquiringRemainingSalaryMillions: remainingSalaryMillions,
    waiverFeeMillions: 0.000001,
  };
}
