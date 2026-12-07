import type {
  GMRetainedSalaryObligation,
} from "./retainedSalaryTypes";

export function createRetainedSalaryObligation(
  input: Omit<GMRetainedSalaryObligation, "id" | "status">
): GMRetainedSalaryObligation {
  if (
    !Number.isSafeInteger(input.teamId) ||
    input.teamId <= 0 ||
    !Number.isSafeInteger(input.playerId) ||
    input.playerId <= 0
  ) {
    throw new Error("Invalid retained salary ownership.");
  }

  if (!input.sourceRecordId.trim()) {
    throw new Error("Missing retained salary source record.");
  }

  if (
    !["outright-election", "release", "trade"].includes(
      input.source
    )
  ) {
    throw new Error("Invalid retained salary source.");
  }

  if (
    !Number.isSafeInteger(input.season) ||
    input.season < 1900 ||
    input.season > 2100
  ) {
    throw new Error("Invalid retained salary season.");
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.createdDate) ||
    !Number.isFinite(Date.parse(input.createdDate)) ||
    new Date(input.createdDate).toISOString().slice(0, 10)
      !== input.createdDate
  ) {
    throw new Error("Invalid retained salary date.");
  }

  for (const amount of [
    input.annualSalaryMillions,
    input.retainedSalaryMillions,
  ]) {
    if (
      amount !== null &&
      (!Number.isFinite(amount) || amount < 0)
    ) {
      throw new Error("Invalid retained salary amount.");
    }
  }

  if (
    input.annualSalaryMillions !== null &&
    input.retainedSalaryMillions !== null &&
    input.retainedSalaryMillions >
      input.annualSalaryMillions
  ) {
    throw new Error("Retained salary exceeds annual salary.");
  }

  return {
    ...input,
    id: crypto.randomUUID(),
    status:
      input.retainedSalaryMillions === null
        ? "requires-review"
        : input.retainedSalaryMillions === 0
          ? "resolved"
          : "active",
  };
}
