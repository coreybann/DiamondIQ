import type { GMUniverse } from "./universeTypes";

export type GMExtensionPayrollCommitment = {
  season: number;
  playerCount: number;
  committedMillions: number;
};

export function getContractExtensionCommitments(
  universe: GMUniverse,
  teamId: number
): GMExtensionPayrollCommitment[] {
  if (!universe.teams.some(team => team.id === teamId)) {
    throw new Error("Organization not found.");
  }

  const totals = new Map<
    number,
    GMExtensionPayrollCommitment
  >();

  for (const offer of universe.contractExtensionOffers ?? []) {
    if (offer.status !== "accepted") continue;

    const player = universe.players.find(
      entry => entry.id === offer.playerId
    );

    if (!player || player.organizationId !== teamId) {
      continue;
    }

    if (
      !Number.isSafeInteger(offer.startSeason) ||
      !Number.isSafeInteger(offer.years) ||
      offer.years < 1 ||
      offer.years > 15 ||
      !Number.isFinite(offer.annualSalaryMillions) ||
      offer.annualSalaryMillions <= 0
    ) {
      throw new Error("Invalid accepted extension.");
    }

    for (
      let season = Math.max(
        universe.season + 1,
        offer.startSeason
      );
      season < offer.startSeason + offer.years;
      season++
    ) {
      const current = totals.get(season) ?? {
        season,
        playerCount: 0,
        committedMillions: 0,
      };

      current.playerCount++;
      current.committedMillions +=
        offer.annualSalaryMillions;

      totals.set(season, current);
    }
  }

  return [...totals.values()]
    .sort((a, b) => a.season - b.season)
    .map(entry => ({
      ...entry,
      committedMillions: Number(
        entry.committedMillions.toFixed(3)
      ),
    }));
}
