import { getPlayingTimePositionMatches } from "./getPlayingTimePositionMatches";

export function getPlayingTimePositionWeight(
  targetPosition: string,
  rosterPosition: string
): number {
  const target = targetPosition.trim().toUpperCase();
  const roster = rosterPosition.trim().toUpperCase();

  if (
    !getPlayingTimePositionMatches(target).includes(roster)
  ) {
    return 0;
  }

  if (target === "SP" && roster === "P") {
    return 5 / 13;
  }

  if (
    (target === "RP" || target === "CP") &&
    roster === "P"
  ) {
    return 8 / 13;
  }

  if (
    ["LF", "CF", "RF"].includes(target) &&
    roster === "OF"
  ) {
    return 1 / 3;
  }

  if (
    ["1B", "2B", "3B", "SS"].includes(target) &&
    roster === "IF"
  ) {
    return 1 / 4;
  }

  return 1;
}
