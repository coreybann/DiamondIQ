import type { GMUniverse } from "./universeTypes";
import { calculateNegotiationElapsedDays } from "./calculateNegotiationElapsedDays";

export function getPlayerNegotiationStartDate(
  universe: GMUniverse,
  playerId: number
): string | null {
  if (
    !Number.isSafeInteger(playerId) ||
    playerId <= 0
  ) {
    throw new Error("Invalid player ID.");
  }

  if (!universe.players.some(
    (player) => player.id === playerId
  )) {
    throw new Error("Player not found.");
  }

  const offers = (
    universe.contractOffers ?? []
  ).filter(
    (offer) => offer.playerId === playerId
  );

  if (offers.length === 0) {
    return null;
  }

  let earliestDate = universe.currentDate;

  for (const offer of offers) {
    calculateNegotiationElapsedDays(
      offer.createdDate,
      universe.currentDate
    );

    if (offer.createdDate < earliestDate) {
      earliestDate = offer.createdDate;
    }
  }

  return earliestDate;
}
