import type { GMUniverse } from "./universeTypes";
import { rankPlayerContractOffers } from "./rankPlayerContractOffers";

export type TeamContractPreferenceContext = {
  playingTimeScore: number;
  competitivenessScore: number;
  familiarityScore: number;
};

export function rankFranchisePlayerOffers(
  universe: GMUniverse,
  playerId: number,
  marketYears: number,
  marketAnnualSalaryMillions: number,
  contextByTeam: ReadonlyMap<
    number,
    TeamContractPreferenceContext
  >
) {
  const player = universe.players.find(
    (entry) => entry.id === playerId
  );

  if (!player) {
    throw new Error("Player not found.");
  }

  if (
    player.organizationId !== null ||
    player.rosterStatus !== "free-agent"
  ) {
    return [];
  }

  const pendingOffers = (
    universe.contractOffers ?? []
  ).filter(
    (offer) =>
      offer.playerId === playerId &&
      offer.status === "pending"
  );

  const offers = pendingOffers.map((offer) => {
    const team = universe.teams.find(
      (entry) => entry.id === offer.teamId
    );

    if (!team) {
      throw new Error("Contract offer team not found.");
    }

    const context = contextByTeam.get(team.id);

    if (!context) {
      throw new Error(
        `Missing contract preference context for ${team.name}.`
      );
    }

    return {
      offerId: offer.id,
      teamId: offer.teamId,
      years: offer.years,
      annualSalaryMillions: offer.annualSalaryMillions,
      option: offer.option,
      ...context,
    };
  });

  return rankPlayerContractOffers(
    player.id,
    player.age,
    marketYears,
    marketAnnualSalaryMillions,
    offers
  );
}
