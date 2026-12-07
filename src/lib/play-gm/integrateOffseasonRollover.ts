import type {
  GMUniverse,
} from "./universeTypes";

import {
  executeOffseasonRollover,
} from "./executeOffseasonRollover";

import {
  getOffseasonStartDate,
} from "./evaluateOffseasonTransition";

export function integrateOffseasonRollover(
  universe: GMUniverse,
  franchiseSeed: string,
  confirmedPayrollPlayers: ReadonlySet<number> = new Set()
) {
  const postseason = universe.postseason;

  if (
    !postseason ||
    postseason.status !== "completed"
  ) {
    return {
      universe,
      transitioned: false,
      rollover: null,
    };
  }

  if (
    postseason.season !== universe.season ||
    !postseason.completedDate
  ) {
    throw new Error(
      "Invalid completed postseason calendar state."
    );
  }

  const transitionDate = getOffseasonStartDate(
    postseason.completedDate
  );

  if (universe.currentDate < transitionDate) {
    return {
      universe,
      transitioned: false,
      rollover: null,
    };
  }

  if (universe.currentDate > transitionDate) {
    throw new Error(
      "Offseason transition date was skipped."
    );
  }

  const rollover = executeOffseasonRollover(
    universe,
    transitionDate,
    franchiseSeed,
    confirmedPayrollPlayers
  );

  return {
    universe: rollover.universe,
    transitioned: true,
    rollover,
  };
}
