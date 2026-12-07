export function generateAINegotiationCooldown(
  teamId: number,
  playerId: number
): number {
  if (
    !Number.isSafeInteger(teamId) ||
    teamId <= 0
  ) {
    throw new Error("Invalid team ID.");
  }

  if (
    !Number.isSafeInteger(playerId) ||
    playerId <= 0
  ) {
    throw new Error("Invalid player ID.");
  }

  const seed = (
    Math.imul(teamId, 73856093) ^
    Math.imul(playerId, 19349663)
  ) >>> 0;

  return 2 + (seed % 4);
}
