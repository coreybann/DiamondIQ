import { resolveContractOffer } from "./resolveContractOffer";
import { signFreeAgent } from "./signFreeAgent";
import type { GMUniverse } from "./universeTypes";

export function acceptAndSignFreeAgent(
  universe: GMUniverse,
  offerId: string
): GMUniverse {
  if (!offerId.trim()) {
    throw new Error("Contract offer ID is required.");
  }

  const acceptedUniverse = resolveContractOffer(
    universe,
    offerId,
    "accepted"
  );

  const signedUniverse = signFreeAgent(
    acceptedUniverse,
    offerId
  );

  return signedUniverse;
}
