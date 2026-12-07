export type GMDeferredElectionConfirmation = {
  forfeitsTerminationPay: boolean | null;
  writtenAssociationConfirmation: boolean;
};

export function validateDeferredElectionConfirmation(
  confirmation?: GMDeferredElectionConfirmation
) {
  if (
    !confirmation ||
    confirmation.forfeitsTerminationPay === null
  ) {
    return {
      valid: false,
      requiresReview: true,
      reason: "Termination-pay treatment is unconfirmed.",
    };
  }

  if (
    typeof confirmation.forfeitsTerminationPay !== "boolean" ||
    typeof confirmation.writtenAssociationConfirmation !== "boolean"
  ) {
    throw new Error("Invalid deferred election confirmation.");
  }

  if (
    confirmation.forfeitsTerminationPay &&
    !confirmation.writtenAssociationConfirmation
  ) {
    return {
      valid: false,
      requiresReview: true,
      reason: "Written Association confirmation is required.",
    };
  }

  return {
    valid: true,
    requiresReview: false,
    reason: null,
  };
}
