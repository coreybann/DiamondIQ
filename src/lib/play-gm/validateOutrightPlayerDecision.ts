import type { GMPlayer } from "./universeTypes";
import {
  evaluateDeferredOutrightElection,
} from "./evaluateDeferredOutrightElection";

export type GMOutrightPlayerDecision =
  | "accept-assignment"
  | "refuse-consent"
  | "elect-free-agency";

export function validateOutrightPlayerDecision(
  player: GMPlayer,
  decision: GMOutrightPlayerDecision
) {
  const rights = evaluateDeferredOutrightElection(player);

  const allowedDecisions: GMOutrightPlayerDecision[] = [];

  if (!rights.requiresReview) {
    allowedDecisions.push("accept-assignment");
  }

  if (rights.requiresConsent === true) {
    allowedDecisions.push("refuse-consent");
  }

  if (rights.canElectImmediately === true) {
    allowedDecisions.push("elect-free-agency");
  }

  if (
    ![
      "accept-assignment",
      "refuse-consent",
      "elect-free-agency",
    ].includes(decision)
  ) {
    throw new Error("Invalid outright player decision.");
  }

  if (!allowedDecisions.includes(decision)) {
    return {
      valid: false,
      decision,
      allowedDecisions,
      requiresReview: rights.requiresReview,
      grantsAssignmentConsent: false,
      retainsDeferredElection: false,
      reason: rights.requiresReview
        ? "Assignment rights require review."
        : "Player is not eligible for this decision.",
    };
  }

  return {
    valid: true,
    decision,
    allowedDecisions,
    requiresReview: rights.requiresReview,
    grantsAssignmentConsent:
      decision === "accept-assignment" &&
      rights.requiresConsent === true,
    retainsDeferredElection:
      decision === "accept-assignment" &&
      rights.canElectAfterSeason === true,
    reason: null,
  };
}
