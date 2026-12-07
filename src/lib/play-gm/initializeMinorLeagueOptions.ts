import type { GMUniverse } from "./universeTypes";
import optionDataset from "../../../data/play-gm/player-option-balances-2027.json";

const records = new Map(
  optionDataset.records.map(record => [
    record.playerId,
    record,
  ])
);

export function initializeMinorLeagueOptions(
  universe: GMUniverse
): GMUniverse {
  let changed = false;

  const players = universe.players.map(player => {
    if (player.organizationId === null) {
      return player;
    }

    const existing = player.minorLeagueOptions;

    const record =
      universe.season === optionDataset.season
        ? records.get(player.id)
        : undefined;

    let updated = player;

    if (
      record &&
      record.majorLeagueServiceDays !== null &&
      player.assignmentRights?.majorLeagueServiceDays == null
    ) {
      updated = {
        ...updated,
        assignmentRights: {
          previousCareerOutrights: null,
          priorSeasonSuperTwo: null,
          ...player.assignmentRights,
          majorLeagueServiceDays:
            record.majorLeagueServiceDays,
        },
      };
    }

    const untouchedUnknown =
      existing?.source === "unknown" &&
      existing.season === universe.season &&
      existing.optionalAssignmentsThisSeason === 0 &&
      existing.optionalAssignmentDaysThisSeason === 0 &&
      !existing.optionUsedThisSeason &&
      !existing.lastOptionalAssignmentDate &&
      !existing.lastRecallDate;

    const sourcedOptions =
      record?.remainingOptionYears ?? null;

    if (
      !existing ||
      (untouchedUnknown && sourcedOptions !== null)
    ) {
      updated = {
        ...updated,
        minorLeagueOptions: {
          remainingOptionYears: sourcedOptions,
          season: universe.season,
          optionUsedThisSeason: false,
          optionalAssignmentsThisSeason: 0,
          optionalAssignmentDaysThisSeason: 0,
          lastOptionalAssignmentDate: null,
          lastRecallDate: null,
          source:
            sourcedOptions !== null
              ? "sourced"
              : "unknown",
        },
      };
    }

    if (updated !== player) {
      changed = true;
    }

    return updated;
  });

  return changed
    ? { ...universe, players }
    : universe;
}
