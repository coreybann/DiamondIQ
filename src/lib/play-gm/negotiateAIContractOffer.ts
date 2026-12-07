import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import { reviseAIContractForPlayerDemand } from "./reviseAIContractForPlayerDemand";
import { evaluatePlayerContractDecision } from "./evaluatePlayerContractDecision";
import { getPlayerNegotiationStartDate } from "./getPlayerNegotiationStartDate";
import { generatePreferenceBasedCounterOffer } from "./generatePreferenceBasedCounterOffer";
import { evaluateAIOfferPreference } from "./evaluateAIOfferPreference";
import { generateAIBiddingStrategy } from "./generateAIBiddingStrategy";
import { evaluateAINegotiationCooldown } from "./evaluateAINegotiationCooldown";
import { generateAICounterOffer } from "./generateAICounterOffer";
import { evaluateAIBiddingFlexibility } from "./evaluateAIBiddingFlexibility";
import { reviseAIContractOffer } from "./reviseAIContractOffer";
import type { GMUniverse } from "./universeTypes";

export type AINegotiationInput = {
  marketAnnualSalaryMillions: number;
  fitScore: number;
  projectedWar: number;
  needScore: number;
  playerPreference?: {
    marketYears: number;
    contextByTeam: Parameters<
      typeof evaluateAIOfferPreference
    >[4];
  };
};

export function negotiateAIContractOffer(
  universe: GMUniverse,
  humanTeamId: number,
  offerId: string,
  input: AINegotiationInput
) {
  const offers = universe.contractOffers ?? [];

  const existing = offers.find(
    (offer) => offer.id === offerId
  );

  if (!existing) {
    throw new Error("Contract offer not found.");
  }

  if (!isManagementActionAuthorized(universe, humanTeamId, existing.teamId, "freeAgentSignings", "ai")) {
    throw new Error("Cannot automate the human-controlled team.");
  }

  if (existing.status !== "pending") {
    throw new Error("Only pending offers can be negotiated.");
  }

  const cooldown = evaluateAINegotiationCooldown(
    existing,
    universe.currentDate
  );

  if (!cooldown.canRevise) {
    return {
      universe,
      revised: false,
      offer: existing,
      proposal: null,
      approval: null,
      reason: cooldown.reason,
    };
  }

  if (input.playerPreference) {
    const preference = evaluateAIOfferPreference(
      universe,
      offerId,
      input.playerPreference.marketYears,
      input.marketAnnualSalaryMillions,
      input.playerPreference.contextByTeam
    );

    if (preference.isPreferred) {
      const player = universe.players.find(
        entry => entry.id === existing.playerId
      );

      if (!player) {
        throw new Error("Contract offer player not found.");
      }

      const negotiationStartDate =
        getPlayerNegotiationStartDate(
          universe,
          existing.playerId
        ) ?? universe.currentDate;

      const decision = evaluatePlayerContractDecision({
        playerId: existing.playerId,
        age: player.age,
        marketAnnualSalaryMillions:
          input.marketAnnualSalaryMillions,
        negotiationStartDate,
        currentDate: universe.currentDate,
        preferredOfferScore:
          preference.currentPreferenceScore,
      });

      if (decision.decision === "negotiate") {
        const flexibility =
          evaluateAIBiddingFlexibility(
            {
              ...universe,
              contractOffers: offers.filter(
                offer => offer.id !== existing.id
              ),
            },
            existing.teamId
          );

        const salaryLimit = generateAICounterOffer({
          currentAnnualSalaryMillions:
            existing.annualSalaryMillions,
          competingAnnualSalaryMillions:
            existing.annualSalaryMillions,
          marketAnnualSalaryMillions:
            input.marketAnnualSalaryMillions,
          fitScore: input.fitScore,
          financialFlexibilityScore:
            flexibility.financialFlexibilityScore,
        }).maximumAnnualSalaryMillions;

        const revision =
          reviseAIContractForPlayerDemand(
            universe,
            humanTeamId,
            offerId,
            {
              decision,
              currentPreference: {
                playerId: existing.playerId,
                age: player.age,
                years: existing.years,
                annualSalaryMillions:
                  existing.annualSalaryMillions,
                marketYears:
                  input.playerPreference.marketYears,
                marketAnnualSalaryMillions:
                  input.marketAnnualSalaryMillions,
                playingTimeScore:
                  preference.currentOffer.playingTimeScore,
                competitivenessScore:
                  preference.currentOffer.competitivenessScore,
                familiarityScore:
                  preference.currentOffer.familiarityScore,
              },
              maximumAnnualSalaryMillions: salaryLimit,
              projectedWar: input.projectedWar,
              needScore: input.needScore,
            }
          );

        return {
          ...revision,
          proposal: null,
        };
      }
    }
  }

  const competitors = offers.filter(
    (offer) =>
      offer.playerId === existing.playerId &&
      offer.teamId !== existing.teamId &&
      offer.status === "pending"
  );

  if (competitors.length === 0) {
    return {
      universe,
      revised: false,
      offer: existing,
      proposal: null,
      approval: null,
      reason: "No competing contract offers.",
    };
  }

  const preference = input.playerPreference
    ? evaluateAIOfferPreference(
        universe,
        offerId,
        input.playerPreference.marketYears,
        input.marketAnnualSalaryMillions,
        input.playerPreference.contextByTeam
      )
    : null;

  if (preference?.isPreferred) {
    return {
      universe,
      revised: false,
      offer: existing,
      proposal: null,
      approval: null,
      reason: "Current offer is already preferred by the player.",
    };
  }

  const competingAnnualSalaryMillions = Math.max(
    ...competitors.map(
      (offer) => offer.annualSalaryMillions
    )
  );

  const financialFlexibility =
    evaluateAIBiddingFlexibility(
      {
        ...universe,
        contractOffers: offers.filter(
          (offer) => offer.id !== existing.id
        ),
      },
      existing.teamId
    );

  const biddingStrategy = generateAIBiddingStrategy({
    teamId: existing.teamId,
    playerId: existing.playerId,
    fitScore: input.fitScore,
    financialFlexibilityScore:
      financialFlexibility.financialFlexibilityScore,
  });

  const salaryBasedProposal = generateAICounterOffer({
    biddingMultiplier: biddingStrategy.biddingMultiplier,
    currentAnnualSalaryMillions:
      existing.annualSalaryMillions,
    competingAnnualSalaryMillions,
    marketAnnualSalaryMillions:
      input.marketAnnualSalaryMillions,
    fitScore: input.fitScore,
    financialFlexibilityScore:
      financialFlexibility.financialFlexibilityScore,
  });

  let proposal = salaryBasedProposal;

  if (preference && input.playerPreference) {
    const player = universe.players.find(
      entry => entry.id === existing.playerId
    );

    if (!player) {
      throw new Error("Contract offer player not found.");
    }

    const preferenceProposal =
      generatePreferenceBasedCounterOffer({
        currentPreference: {
          playerId: existing.playerId,
          age: player.age,
          years: existing.years,
          annualSalaryMillions:
            existing.annualSalaryMillions,
          marketYears:
            input.playerPreference.marketYears,
          marketAnnualSalaryMillions:
            input.marketAnnualSalaryMillions,
          playingTimeScore:
            preference.currentOffer.playingTimeScore,
          competitivenessScore:
            preference.currentOffer.competitivenessScore,
          familiarityScore:
            preference.currentOffer.familiarityScore,
        },
        preferredCompetingScore:
          preference.preferredPreferenceScore,
        maximumAnnualSalaryMillions:
          salaryBasedProposal.maximumAnnualSalaryMillions,
        biddingMultiplier:
          biddingStrategy.biddingMultiplier,
      });

    proposal = {
      ...salaryBasedProposal,
      ...preferenceProposal,
    };
  }

  if (!proposal.shouldCounter) {
    return {
      universe,
      revised: false,
      offer: existing,
      proposal,
      approval: null,
      reason: proposal.reason,
    };
  }

  const result = reviseAIContractOffer(
    universe,
    humanTeamId,
    offerId,
    {
      years: existing.years,
      annualSalaryMillions:
        proposal.annualSalaryMillions,
      projectedWar: input.projectedWar,
      needScore: input.needScore,
    }
  );

  return {
    ...result,
    proposal,
  };
}
