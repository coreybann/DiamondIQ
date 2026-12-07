import { rankFranchisePlayerOffers } from "./rankFranchisePlayerOffers";

type PreferenceContext = Parameters<
  typeof rankFranchisePlayerOffers
>[4];

export function evaluateAIOfferPreference(
  universe: Parameters<
    typeof rankFranchisePlayerOffers
  >[0],
  offerId: string,
  marketYears: number,
  marketAnnualSalaryMillions: number,
  contextByTeam: PreferenceContext
) {
  const existing = (universe.contractOffers ?? [])
    .find(offer => offer.id === offerId);

  if (!existing) {
    throw new Error("Contract offer not found.");
  }

  if (existing.status !== "pending") {
    throw new Error("Only pending offers can be evaluated.");
  }

  const rankedOffers = rankFranchisePlayerOffers(
    universe,
    existing.playerId,
    marketYears,
    marketAnnualSalaryMillions,
    contextByTeam
  );

  const currentOffer = rankedOffers.find(
    offer => offer.offerId === offerId
  );

  if (!currentOffer) {
    throw new Error("Contract offer preference unavailable.");
  }

  const preferredOffer = rankedOffers[0];

  const competingOffer = rankedOffers.find(
    offer => offer.offerId !== offerId
  ) ?? null;

  const isPreferred =
    preferredOffer.offerId === offerId;

  const preferenceScoreGap = Number(
    Math.max(
      0,
      preferredOffer.overallScore -
        currentOffer.overallScore
    ).toFixed(3)
  );

  return {
    offerId,
    playerId: existing.playerId,
    teamId: existing.teamId,
    rank: currentOffer.rank,
    pendingOfferCount: rankedOffers.length,
    isPreferred,
    hasCompetition: competingOffer !== null,
    currentPreferenceScore: currentOffer.overallScore,
    preferredPreferenceScore: preferredOffer.overallScore,
    preferenceScoreGap,
    currentOffer,
    preferredOffer,
    competingOffer,
    rankedOffers,
  };
}
