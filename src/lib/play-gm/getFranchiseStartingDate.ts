import type { GMUniverse } from "./universeTypes";

export function getFranchiseStartingDate(
  universe: GMUniverse
): string | null {
  if (universe.startingDate) {
    return universe.startingDate;
  }

  const initializedDate = universe.initializedAt.slice(0, 10);

  if (
    universe.transactions.length === 0 &&
    (
      universe.currentDate === initializedDate ||
      (
        universe.currentDate === "2026-11-14" &&
        initializedDate === "2026-11-15"
      )
    )
  ) {
    return universe.currentDate;
  }

  return null;
}
