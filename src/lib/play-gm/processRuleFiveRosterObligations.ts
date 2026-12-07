import type { GMUniverse } from "./universeTypes";

export function hasActiveRuleFiveRestriction(
  universe: GMUniverse,
  playerId: number
): boolean {
  return (universe.ruleFiveRosterObligations ?? []).some(
    record =>
      record.playerId === playerId &&
      ["active", "waivers", "return-pending"]
        .includes(record.status)
  );
}

export function evaluateRuleFiveRosterMove(
  universe: GMUniverse,
  playerId: number,
  move: "activate" | "option" | "outright" |
    "injured-list" | "reinstate" | "designate"
): {
  allowed: boolean;
  reason: string | null;
} {
  if (!hasActiveRuleFiveRestriction(
    universe,
    playerId
  )) {
    return { allowed: true, reason: null };
  }

  if (move === "option" || move === "outright") {
    return {
      allowed: false,
      reason:
        "Rule 5 roster restrictions require waiver and return procedures.",
    };
  }

  return { allowed: true, reason: null };
}

export function processRuleFiveRosterObligations(
  universe: GMUniverse,
  regularSeasonOpeningDate: string,
  regularSeasonEndDate: string
): {
  universe: GMUniverse;
  activeDaysRecorded: number;
  injuredDaysRecorded: number;
  fulfilled: number;
  carriedForward: number;
  violations: { playerId: number; reason: string }[];
} {
  function validDate(value: string): boolean {
    const date = new Date(value + "T00:00:00Z");

    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }

  if (
    !validDate(universe.currentDate) ||
    !validDate(regularSeasonOpeningDate) ||
    !validDate(regularSeasonEndDate) ||
    regularSeasonOpeningDate > regularSeasonEndDate ||
    !regularSeasonOpeningDate.startsWith(
      universe.season + "-"
    ) ||
    !regularSeasonEndDate.startsWith(
      universe.season + "-"
    )
  ) {
    throw new Error("Invalid Rule 5 retention calendar.");
  }

  const updated = structuredClone(universe);

  const result = {
    universe: updated,
    activeDaysRecorded: 0,
    injuredDaysRecorded: 0,
    fulfilled: 0,
    carriedForward: 0,
    violations: [] as {
      playerId: number;
      reason: string;
    }[],
  };

  if (
    updated.currentDate < regularSeasonOpeningDate ||
    updated.currentDate > regularSeasonEndDate
  ) {
    return result;
  }

  for (const obligation of
    updated.ruleFiveRosterObligations ?? []
  ) {
    if (obligation.status !== "active") continue;

    if (
      obligation.requiredRosterSeason >
        updated.season
    ) {
      continue;
    }

    if (
      obligation.lastProcessedDate ===
        updated.currentDate
    ) {
      continue;
    }

    if (
      obligation.lastProcessedDate !== null &&
      obligation.lastProcessedDate >
        updated.currentDate
    ) {
      throw new Error(
        "Rule 5 service cannot be processed backward."
      );
    }

    const player = updated.players.find(
      entry => entry.id === obligation.playerId
    );

    const team = updated.teams.find(
      entry =>
        entry.id === obligation.currentOrganizationId
    );

    if (
      !player ||
      !team ||
      player.organizationId !== team.id ||
      !team.playerIds.includes(obligation.playerId)
    ) {
      result.violations.push({
        playerId: obligation.playerId,
        reason: "Rule 5 player ownership inconsistent.",
      });

      continue;
    }

    if (
      obligation.requiredRosterSeason <
        updated.season
    ) {
      result.violations.push({
        playerId: player.id,
        reason: "Previous Rule 5 season remains unresolved.",
      });

      continue;
    }

    const previousDate = new Date(
      updated.currentDate + "T00:00:00Z"
    );

    previousDate.setUTCDate(
      previousDate.getUTCDate() - 1
    );

    const expectedPreviousDate =
      previousDate.toISOString().slice(0, 10);

    if (
      updated.currentDate !== regularSeasonOpeningDate &&
      obligation.lastProcessedDate !== expectedPreviousDate
    ) {
      result.violations.push({
        playerId: player.id,
        reason: "Unprocessed Rule 5 roster service dates.",
      });

      continue;
    }

    if (
      player.rosterStatus === "active" &&
      player.onActiveRoster &&
      player.onFortyMan
    ) {
      obligation.accumulatedActiveRosterDays++;
      result.activeDaysRecorded++;
    } else if (
      player.rosterStatus === "injured" &&
      !player.onActiveRoster
    ) {
      obligation.accumulatedInjuredListDays++;
      result.injuredDaysRecorded++;
    } else {
      result.violations.push({
        playerId: player.id,
        reason:
          "Rule 5 player must remain active or on the injured list.",
      });

      continue;
    }

    obligation.lastProcessedDate =
      updated.currentDate;

    const minimumMet =
      obligation.accumulatedActiveRosterDays >=
        obligation.requiredActiveRosterDays;

    const originalRequiredSeasonCompleted =
      updated.currentDate === regularSeasonEndDate;

    const carriedFromPreviousSeason =
      updated.season > obligation.draftSeason;

    if (
      minimumMet &&
      (
        originalRequiredSeasonCompleted ||
        carriedFromPreviousSeason
      )
    ) {
      obligation.status = "fulfilled";
      obligation.resolvedDate =
        updated.currentDate;

      result.fulfilled++;
    } else if (originalRequiredSeasonCompleted) {
      obligation.requiredRosterSeason =
        updated.season + 1;

      result.carriedForward++;
    }
  }

  return result;
}
