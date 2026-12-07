export function isRosterPitcher(
  position: string
): boolean {
  return [
    "P", "SP", "RP", "CP", "LHP", "RHP",
  ].includes(position.trim().toUpperCase());
}
