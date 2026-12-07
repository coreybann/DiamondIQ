export function getMinimumRosterPositionDepth(
  position: string
): number {
  switch (position.trim().toUpperCase()) {
    case "SP":
      return 5;

    case "RP":
    case "CP":
      return 7;

    case "P":
      return 12;

    case "C":
      return 2;

    case "1B":
    case "2B":
    case "3B":
    case "SS":
      return 1;

    case "LF":
    case "CF":
    case "RF":
    case "OF":
      return 4;

    case "IF":
      return 4;

    case "DH":
      return 0;

    default:
      return 1;
  }
}
