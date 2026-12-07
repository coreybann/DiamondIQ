import {
  calculateWaiverDeadline,
  isOffseasonWaiverDate,
  isWaiverBusinessDay,
} from "./calculateWaiverDeadline";

export function calculateLatestWaiverPlacementDate(
  designationDate: string,
  resolutionDeadline: string
): string | null {
  function validateDate(value: string): number {
    const timestamp = Date.parse(value + "T00:00:00Z");

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().slice(0, 10) !== value
    ) {
      throw new Error("Invalid DFA calendar date.");
    }

    return timestamp;
  }

  const designation = validateDate(designationDate);
  const deadline = validateDate(resolutionDeadline);

  if (deadline < designation) {
    throw new Error("Invalid DFA resolution deadline.");
  }

  const latest = new Date(deadline);

  latest.setUTCDate(latest.getUTCDate() - 1);

  while (latest.getTime() >= designation) {
    const latestDate = latest.toISOString().slice(0, 10);

    if (
      (
        !isOffseasonWaiverDate(latestDate) ||
        isWaiverBusinessDay(latestDate)
      ) &&
      calculateWaiverDeadline(latestDate) <= resolutionDeadline
    ) {
      return latestDate;
    }

    latest.setUTCDate(latest.getUTCDate() - 1);
  }

  return null;
}
