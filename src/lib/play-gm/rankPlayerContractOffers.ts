import type { GMContractOfferOption } from "./contractOfferTypes";
import { evaluatePlayerContractPreference } from "./evaluatePlayerContractPreference";

export type PlayerContractRankingInput = {
  offerId: string;
  teamId: number;
  years: number;
  annualSalaryMillions: number;
  option?: GMContractOfferOption;
  playingTimeScore: number;
  competitivenessScore: number;
  familiarityScore: number;
};

export function rankPlayerContractOffers(
  playerId: number,
  age: number | null,
  marketYears: number,
  marketAnnualSalaryMillions: number,
  offers: readonly PlayerContractRankingInput[]
) {
  const offerIds = new Set<string>();

  const ranked = offers.map((offer) => {
    if (
      !offer.offerId.trim() ||
      offerIds.has(offer.offerId) ||
      !Number.isSafeInteger(offer.teamId) ||
      offer.teamId <= 0
    ) {
      throw new Error("Invalid or duplicate contract offer.");
    }

    offerIds.add(offer.offerId);

    const evaluation = evaluatePlayerContractPreference({
      playerId,
      age,
      years: offer.years,
      annualSalaryMillions: offer.annualSalaryMillions,
      option: offer.option,
      marketYears,
      marketAnnualSalaryMillions,
      playingTimeScore: offer.playingTimeScore,
      competitivenessScore: offer.competitivenessScore,
      familiarityScore: offer.familiarityScore,
    });

    return {
      ...offer,
      ...evaluation,
    };
  });

  ranked.sort(
    (a, b) =>
      b.overallScore - a.overallScore ||
      b.totalValueMillions - a.totalValueMillions ||
      b.annualSalaryMillions - a.annualSalaryMillions ||
      a.offerId.localeCompare(b.offerId)
  );

  return ranked.map((offer, index) => ({
    ...offer,
    rank: index + 1,
  }));
}
