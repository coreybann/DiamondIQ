import {
  isManagementActionAuthorized,
} from "./managementResponsibilityAuthorization";

import type { GMUniverse } from "./universeTypes";

import {
  evaluateContractExtensionEligibility,
} from "./evaluateContractExtensionEligibility";

import {
  evaluateContractExtensionValue,
} from "./evaluateContractExtensionValue";

import {
  getEarliestExtensionStartSeason,
} from "./validateContractExtensionOffer";

import {
  executeContractExtension,
  resolveContractExtensionCounteroffer,
} from "./executeContractExtension";

import {
  getContractExtensionCommitments,
} from "./getContractExtensionCommitments";

type ExtensionProjection = {
  playerId: number;
  projectedWar: number;
};

export function runAIContractExtensions(
  universe: GMUniverse,
  humanTeamId: number,
  projections: readonly ExtensionProjection[],
  maximumOffers: number = 3
): {
  universe: GMUniverse;
  offers: number;
  accepted: number;
  counteroffers: number;
} {
  if (!universe.teams.some(team => team.id === humanTeamId)) {
    throw new Error("Human organization not found.");
  }

  if (
    !Number.isSafeInteger(maximumOffers) ||
    maximumOffers < 0
  ) {
    throw new Error("Invalid AI extension limit.");
  }

  const summary = {
    offers: 0,
    accepted: 0,
    counteroffers: 0,
  };

  // Conduct extension rounds weekly.
  const day = Number(universe.currentDate.slice(8, 10));

  if (
    ![1, 8, 15, 22].includes(day) ||
    maximumOffers === 0
  ) {
    return { universe, ...summary };
  }

  const projectionMap = new Map(
    projections
      .filter(entry => Number.isFinite(entry.projectedWar))
      .map(entry => [
        entry.playerId,
        entry.projectedWar,
      ])
  );

  let updated = universe;

  const teams = universe.teams
    .filter(team =>
      isManagementActionAuthorized(
        universe,
        humanTeamId,
        team.id,
        "contractExtensions",
        "ai"
      )
    )
    .slice()
    .sort((a, b) => a.id - b.id);

  // Rotate organization priority throughout the season.
  const offset =
    Math.floor(
      Date.parse(universe.currentDate) / 86400000
    ) % teams.length;

  const orderedTeams = [
    ...teams.slice(offset),
    ...teams.slice(0, offset),
  ];

  for (const originalTeam of orderedTeams) {
    if (summary.offers >= maximumOffers) break;

    const team = updated.teams.find(
      entry => entry.id === originalTeam.id
    )!;

    const budget =
      team.ownershipBudget?.targetPayrollMillions ??
      team.payrollBudgetMillions;

    if (
      budget === undefined ||
      !Number.isFinite(budget) ||
      budget <= 0 ||
      !team.payrollKnown ||
      !Number.isFinite(team.payrollMillions) ||
      team.payrollMillions >= budget
    ) {
      continue;
    }

    const confirmedBudget: number = budget;

    const commitments =
      getContractExtensionCommitments(
        updated,
        team.id
      );

    function affordable(
      startSeason: number,
      years: number,
      annualSalary: number
    ): boolean {
      if (annualSalary > confirmedBudget * 0.15) {
        return false;
      }

      for (
        let season = startSeason;
        season < startSeason + years;
        season++
      ) {
        const committed = commitments.find(
          entry => entry.season === season
        )?.committedMillions ?? 0;

        if (
          committed + annualSalary > confirmedBudget * 0.40
        ) {
          return false;
        }
      }

      return (
        team.payrollMillions + annualSalary <= confirmedBudget
      );
    }

    const candidates = updated.players
      .filter(player => {
        const war = projectionMap.get(player.id);

        return (
          player.organizationId === team.id &&
          player.age !== null &&
          player.age >= 21 &&
          player.age <= 31 &&
          war !== undefined &&
          war >= 2 &&
          player.salaryMillions !== null &&
          Number.isFinite(player.salaryMillions) &&
          player.salaryMillions >= 0 &&
          (
            player.contractTerms === undefined ||
            player.contractTerms.endSeason <=
              updated.season + 1
          ) &&
          !(updated.contractExtensionOffers ?? []).some(
            offer =>
              offer.playerId === player.id &&
              (
                offer.status === "accepted" ||
                offer.status === "pending" ||
                offer.status === "countered" ||
                offer.offeredDate.slice(0, 4) ===
                  updated.currentDate.slice(0, 4)
              )
          ) &&
          evaluateContractExtensionEligibility(
            updated,
            team.id,
            player.id
          ).eligible
        );
      })
      .sort((a, b) =>
        projectionMap.get(b.id)! -
        projectionMap.get(a.id)! ||
        (a.age ?? 30) - (b.age ?? 30) ||
        a.id - b.id
      );

    for (const player of candidates) {
      const war = projectionMap.get(player.id)!;

      const valuation = evaluateContractExtensionValue(
        updated,
        player.id,
        war
      );

      const startSeason =
        getEarliestExtensionStartSeason(
          updated,
          player.id
        );

      const years = valuation.recommendedYears;

      const annualSalaryMillions = Number(
        Math.max(
          valuation.minimumAnnualSalaryMillions,
          valuation.recommendedAnnualSalaryMillions * 0.9
        ).toFixed(3)
      );

      if (
        !affordable(
          startSeason,
          years,
          annualSalaryMillions
        )
      ) {
        continue;
      }

      updated = executeContractExtension(
        updated,
        {
          playerId: player.id,
          teamId: team.id,
          startSeason,
          years,
          annualSalaryMillions,
        },
        war
      );

      summary.offers++;

      const offer =
        updated.contractExtensionOffers!.at(-1)!;

      if (offer.status === "accepted") {
        summary.accepted++;
      } else if (
        offer.status === "countered" &&
        offer.counteroffer
      ) {
        summary.counteroffers++;

        const counter = offer.counteroffer;

        const accept = affordable(
          offer.startSeason,
          counter.years,
          counter.annualSalaryMillions
        );

        updated = resolveContractExtensionCounteroffer(
          updated,
          team.id,
          offer.id,
          accept ? "accept" : "withdraw"
        );

        if (accept) summary.accepted++;
      }

      // At most one negotiation per organization per round.
      break;
    }
  }

  return {
    universe: updated,
    ...summary,
  };
}
