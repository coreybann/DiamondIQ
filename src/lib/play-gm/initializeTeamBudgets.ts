import type { GMUniverse } from "./universeTypes";

import {
  initializeSimulatedOwnershipBudgets,
} from "./initializeSimulatedOwnershipBudgets";

export function initializeTeamBudgets(
  universe: GMUniverse
): GMUniverse {
  return initializeSimulatedOwnershipBudgets(universe);
}
