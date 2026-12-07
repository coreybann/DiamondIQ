import type { GMContractOffer } from "./contractOfferTypes";
import { generateAINegotiationCooldown } from "./generateAINegotiationCooldown";
import { calculateNegotiationElapsedDays } from "./calculateNegotiationElapsedDays";

export function evaluateAINegotiationCooldown(
  offer: GMContractOffer,
  currentDate: string
) {
  const cooldownDays = generateAINegotiationCooldown(
    offer.teamId,
    offer.playerId
  );

  const lastActivityDate =
    offer.lastRevisedDate ?? offer.createdDate;

  calculateNegotiationElapsedDays(
    offer.createdDate,
    lastActivityDate
  );

  const elapsedDays = calculateNegotiationElapsedDays(
    lastActivityDate,
    currentDate
  );

  const remainingDays = Math.max(
    0,
    cooldownDays - elapsedDays
  );

  const cooldownComplete = remainingDays === 0;

  const canRevise =
    offer.status === "pending" &&
    cooldownComplete;

  const reason =
    offer.status !== "pending"
      ? "Contract offer is no longer pending."
      : !cooldownComplete
        ? `Negotiation cooldown requires ${remainingDays} more day(s).`
        : "Team is eligible to revise its contract offer.";

  return {
    offerId: offer.id,
    teamId: offer.teamId,
    playerId: offer.playerId,
    currentDate,
    lastActivityDate,
    cooldownDays,
    elapsedDays,
    remainingDays,
    cooldownComplete,
    canRevise,
    reason,
  };
}
