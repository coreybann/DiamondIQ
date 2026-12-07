export function getPlayingTimePositionMatches(
  position: string
): string[] {
  const normalized = position.trim().toUpperCase();

  switch (normalized) {
    case "SP":
      return ["SP", "P"];

    case "RP":
    case "CP":
      return ["RP", "CP", "P"];

    case "P":
      return ["P", "SP", "RP", "CP"];

    case "LF":
    case "CF":
    case "RF":
      return [normalized, "OF"];

    case "OF":
      return ["OF", "LF", "CF", "RF"];

    case "1B":
    case "2B":
    case "3B":
    case "SS":
      return [normalized, "IF"];

    case "IF":
      return ["IF", "1B", "2B", "3B", "SS"];

    default:
      return [normalized];
  }
}
