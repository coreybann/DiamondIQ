export function getPositionPlayingTimeCapacity(
  position: string
): number {
  const normalized = position.trim().toUpperCase();

  switch (normalized) {
    case "SP":
      return 5;

    case "RP":
    case "CP":
      return 8;

    case "P":
      return 13;

    case "OF":
      return 3;

    case "IF":
      return 4;

    case "C":
    case "1B":
    case "2B":
    case "3B":
    case "SS":
    case "LF":
    case "CF":
    case "RF":
    case "DH":
      return 1;

    default:
      return 1;
  }
}
