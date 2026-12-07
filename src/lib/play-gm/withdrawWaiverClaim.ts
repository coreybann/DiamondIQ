import type { GMUniverse } from "./universeTypes";

export function withdrawWaiverClaim(
  universe: GMUniverse,
  claimingTeamId: number,
  claimId: string
): GMUniverse {
  const claims = (universe.waiverClaims ?? []).filter(
    entry => entry.id === claimId
  );

  if (claims.length === 0) {
    throw new Error("Waiver claim not found.");
  }

  if (claims.length !== 1) {
    throw new Error("Duplicate waiver claim identifiers.");
  }

  const claim = claims[0];

  if (claim.claimingTeamId !== claimingTeamId) {
    throw new Error(
      "Waiver claim belongs to another organization."
    );
  }

  if (!universe.teams.some(
    team => team.id === claimingTeamId
  )) {
    throw new Error("Claiming organization not found.");
  }

  throw new Error(
    "Registered waiver claims are irrevocable and cannot be withdrawn."
  );
}
