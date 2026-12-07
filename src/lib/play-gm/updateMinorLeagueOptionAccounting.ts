import type { GMUniverse } from "./universeTypes";
import { getSeasonalRosterLimits } from "./getSeasonalRosterLimits";

export function updateMinorLeagueOptionAccounting(
  universe: GMUniverse,
  openingDay: string,
  regularSeasonEnd: string
): GMUniverse {
  const limits = getSeasonalRosterLimits(
    universe.currentDate,
    openingDay,
    regularSeasonEnd
  );

  if (!limits.inRegularSeason) {
    return universe;
  }

  return {
    ...universe,
    players: universe.players.map(player => {
      const options = player.minorLeagueOptions;

      if (
        !options ||
        options.source === "unknown" ||
        options.remainingOptionYears === null ||
        options.season !== universe.season ||
        !options.lastOptionalAssignmentDate ||
        options.lastRecallDate ||
        player.rosterStatus !== "minor-league" ||
        !player.onFortyMan ||
        player.onActiveRoster
      ) {
        return player;
      }

      const startDate = [
        options.lastOptionalAssignmentDate,
        options.lastAccountedAssignmentDate ??
          options.lastOptionalAssignmentDate,
        openingDay,
      ].sort().at(-1)!;

      const elapsedDays = Math.floor(
        (Date.parse(universe.currentDate) -
          Date.parse(startDate)) / 86400000
      );

      if (
        !Number.isFinite(elapsedDays) ||
        elapsedDays <= 0
      ) {
        return player;
      }

      const totalDays =
        options.optionalAssignmentDaysThisSeason +
        elapsedDays;

      const consumeOption =
        totalDays >= 20 &&
        !options.optionUsedThisSeason &&
        options.remainingOptionYears > 0;

      return {
        ...player,
        minorLeagueOptions: {
          ...options,
          optionalAssignmentDaysThisSeason: totalDays,
          lastAccountedAssignmentDate:
            universe.currentDate,
          remainingOptionYears:
            options.remainingOptionYears -
            (consumeOption ? 1 : 0),
          optionUsedThisSeason:
            options.optionUsedThisSeason ||
            consumeOption,
        },
      };
    }),
  };
}
