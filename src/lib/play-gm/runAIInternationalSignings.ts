import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

import {
  getOrganizationInternationalBonusPool,
  getInternationalBonusPoolRemaining,
} from "./internationalBonusPools";

import {
  validateInternationalSigningOffer,
} from "./validateInternationalSigningOffer";

import {
  submitInternationalSigningOffer,
} from "./internationalSigningOffers";

import {
  executeInternationalSigning,
  validateInternationalOfferCommitments,
} from "./executeInternationalSigning";

export const AI_INTERNATIONAL_SIGNING_RULES = {
  offerDays: [2, 9, 16, 23],
  maximumOffersPerRound: 3,
  maximumPendingOffers: 8,
  minimumScoutingLevel: 1,
  minimumEstimatedPotential: 35,
} as const;

export type GMAIInternationalSigningResult = {
  universe: GMUniverse;
  organizationsSubmittingOffers: number;
  offersSubmitted: number;
  signingsCompleted: number;
  rejectedOffers: number;
  humanSigningsCompleted: number;
  aiSigningsCompleted: number;
};

export function runAIInternationalSignings(
  universe: GMUniverse,
  humanTeamId: number,
  franchiseSeed: string
): GMAIInternationalSigningResult {
  const result: GMAIInternationalSigningResult = {
    universe,
    organizationsSubmittingOffers: 0,
    offersSubmitted: 0,
    signingsCompleted: 0,
    rejectedOffers: 0,
    humanSigningsCompleted: 0,
    aiSigningsCompleted: 0,
  };

  if (!universe.teams.some(
    team => team.id === humanTeamId
  )) {
    throw new Error("Unknown human organization.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("International signing seed required.");
  }

  const state = universe.internationalFreeAgency;

  if (
    !state ||
    state.status !== "open" ||
    universe.currentDate < state.signingPeriodStart ||
    universe.currentDate > state.signingPeriodEnd
  ) {
    return result;
  }

  validateInternationalOfferCommitments(universe);

  let updated = universe;

  const day = Number(
    universe.currentDate.slice(8, 10)
  );

  const offerDay =
    AI_INTERNATIONAL_SIGNING_RULES.offerDays
      .some(value => value === day) ||
    universe.currentDate === state.signingPeriodEnd;

  if (offerDay) {
    const teams = universe.teams
      .filter(team => isManagementActionAuthorized(universe, humanTeamId, team.id, "internationalSignings", "ai"))
      .sort((a, b) => a.id - b.id);

    for (const team of teams) {
      const currentState =
        updated.internationalFreeAgency!;

      if (
        currentState.offers.some(
          offer =>
            offer.teamId === team.id &&
            offer.offeredDate === updated.currentDate
        )
      ) {
        continue;
      }

      const pendingCount =
        currentState.offers.filter(
          offer =>
            offer.teamId === team.id &&
            offer.status === "pending"
        ).length;

      const offerLimit = Math.min(
        AI_INTERNATIONAL_SIGNING_RULES
          .maximumOffersPerRound,
        Math.max(
          0,
          AI_INTERNATIONAL_SIGNING_RULES
            .maximumPendingOffers - pendingCount
        )
      );

      if (offerLimit === 0) {
        continue;
      }

      const random = createSimulationRandom(
        JSON.stringify([
          franchiseSeed,
          currentState.signingYear,
          team.id,
          updated.currentDate,
          "ai-international-offers",
        ])
      );

      const reports = currentState.scoutingReports
        .filter(
          report =>
            report.teamId === team.id &&
            report.scoutingLevel >=
              AI_INTERNATIONAL_SIGNING_RULES
                .minimumScoutingLevel &&
            report.estimatedPotential >=
              AI_INTERNATIONAL_SIGNING_RULES
                .minimumEstimatedPotential
        )
        .sort(
          (a, b) =>
            a.prospectId - b.prospectId
        );

      const candidates = reports
        .map(report => {
          const prospect =
            currentState.prospects.find(
              entry => entry.id === report.prospectId
            );

          if (
            !prospect ||
            prospect.status !== "available" ||
            prospect.signingOrganizationId !== null
          ) {
            return null;
          }

          const previousOffers =
            currentState.offers.filter(
              offer =>
                offer.teamId === team.id &&
                offer.prospectId === prospect.id
            );

          if (
            previousOffers.some(
              offer =>
                offer.status === "pending" ||
                offer.status === "accepted"
            ) ||
            previousOffers.length >= 3
          ) {
            return null;
          }

          const multiplier =
            0.95 + random() * 0.20 +
            previousOffers.length * 0.10;

          const bonus = Math.max(
            0.001,
            Math.round(
              prospect.expectedBonusMillions *
              multiplier * 1000
            ) / 1000
          );

          return {
            prospectId: prospect.id,
            bonus,
            score:
              report.estimatedPotential +
              report.estimatedCurrentAbility * 0.25 +
              report.confidence * 0.05 +
              random() * 8 -
              Math.log1p(bonus) * 5,
          };
        })
        .filter(
          (candidate): candidate is NonNullable<
            typeof candidate
          > => candidate !== null
        )
        .sort(
          (a, b) =>
            b.score - a.score ||
            a.prospectId - b.prospectId
        );

      let submitted = 0;

      for (const candidate of candidates) {
        if (submitted >= offerLimit) {
          break;
        }

        const pool =
          getOrganizationInternationalBonusPool(
            updated,
            team.id
          );

        const remaining =
          getInternationalBonusPoolRemaining(pool);

        if (
          candidate.bonus > 0.01 &&
          candidate.bonus > remaining
        ) {
          continue;
        }

        const validation =
          validateInternationalSigningOffer(
            updated,
            team.id,
            candidate.prospectId,
            candidate.bonus
          );

        if (!validation.valid) {
          continue;
        }

        updated = submitInternationalSigningOffer(
          updated,
          team.id,
          candidate.prospectId,
          candidate.bonus
        );

        submitted++;
      }

      if (submitted > 0) {
        result.organizationsSubmittingOffers++;
        result.offersSubmitted += submitted;
      }
    }
  }

  const pendingProspectIds = [
    ...new Set(
      updated.internationalFreeAgency!.offers
        .filter(offer => offer.status === "pending")
        .map(offer => offer.prospectId)
    ),
  ].sort((a, b) => a - b);

  const previousSignings =
    updated.internationalFreeAgency!.signings.length;

  const previousRejected =
    updated.internationalFreeAgency!.offers.filter(
      offer => offer.status === "rejected"
    ).length;

  for (const prospectId of pendingProspectIds) {
    updated = executeInternationalSigning(
      updated,
      prospectId,
      franchiseSeed
    );
  }

  const completed =
    updated.internationalFreeAgency!.signings.slice(
      previousSignings
    );

  result.signingsCompleted = completed.length;

  result.humanSigningsCompleted =
    completed.filter(
      signing => signing.teamId === humanTeamId
    ).length;

  result.aiSigningsCompleted =
    completed.length -
    result.humanSigningsCompleted;

  result.rejectedOffers =
    updated.internationalFreeAgency!.offers.filter(
      offer => offer.status === "rejected"
    ).length - previousRejected;

  validateInternationalOfferCommitments(updated);

  result.universe = updated;

  return result;
}
