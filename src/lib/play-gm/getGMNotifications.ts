import type {
  GMUniverse,
} from "./universeTypes";

export type GMNotificationSeverity =
  "critical" | "warning" | "info";

export type GMNotification = {
  id: string;
  severity: GMNotificationSeverity;
  category: "roster" | "transactions" | "lineups" | "pitching";
  title: string;
  description: string;
  route: string;
};

export function getGMNotifications(
  universe: GMUniverse,
  teamId: number,
  phase: string
): GMNotification[] {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    throw new Error("Unknown notification team.");
  }

  const notifications: GMNotification[] = [];

  function add(notification: GMNotification) {
    notifications.push(notification);
  }

  const owned = universe.players.filter(
    player =>
      player.organizationId === teamId &&
      team.playerIds.includes(player.id)
  );

  const active = owned.filter(
    player =>
      player.onActiveRoster &&
      player.onFortyMan &&
      player.rosterStatus === "active"
  );

  const fortyMan = owned.filter(
    player => player.onFortyMan
  );

  const pendingDFA = universe.dfaRecords?.filter(
    record =>
      record.resolvedDate === null &&
      owned.some(player => player.id === record.playerId)
  ) ?? [];

  const pendingIds = new Set(
    pendingDFA.map(record => record.playerId)
  );

  const eligible = active.filter(
    player => !pendingIds.has(player.id)
  );

  const pitchers = eligible.filter(
    player => ["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    )
  );

  const hitters = eligible.filter(
    player => !["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    )
  );

  const hitterIds = new Set(
    hitters.map(player => player.id)
  );

  const pitcherIds = new Set(
    pitchers.map(player => player.id)
  );

  const playingSeason =
    phase === "regular-season" ||
    phase === "postseason";

  if (fortyMan.length > 40) {
    add({
      id: "forty-man-over-limit",
      severity: "critical",
      category: "roster",
      title: "40-man roster exceeds limit",
      description:
        String(fortyMan.length) +
        " players occupy the 40-man roster.",
      route: "roster",
    });
  } else if (fortyMan.length === 40) {
    add({
      id: "forty-man-full",
      severity: "info",
      category: "roster",
      title: "40-man roster is full",
      description:
        "Additional roster moves may require an available spot.",
      route: "roster",
    });
  }

  if (playingSeason && hitters.length < 9) {
    add({
      id: "insufficient-hitters",
      severity: "critical",
      category: "roster",
      title: "Insufficient active hitters",
      description:
        String(hitters.length) +
        " eligible hitters available. At least nine are required.",
      route: "roster",
    });
  }

  if (playingSeason && pitchers.length < 5) {
    add({
      id: "insufficient-pitchers",
      severity: "critical",
      category: "roster",
      title: "Insufficient active pitchers",
      description:
        String(pitchers.length) +
        " eligible pitchers available. At least five are required.",
      route: "roster",
    });
  }

  if (pendingDFA.length > 0) {
    add({
      id: "pending-dfa",
      severity: "warning",
      category: "transactions",
      title: "Pending DFA transactions",
      description:
        String(pendingDFA.length) +
        " designated players have unresolved transactions.",
      route: "roster",
    });
  }

  const configuration =
    universe.teamLineupConfigurations?.find(
      entry => entry.teamId === teamId
    );

  if (
    playingSeason &&
    configuration?.lineupManagement === "manual"
  ) {
    for (const hand of ["L", "R"] as const) {
      const lineup = configuration.battingLineups.find(
        entry => entry.opponentHand === hand
      );

      if (!lineup || lineup.slots.length !== 9) {
        add({
          id: "incomplete-lineup-" + hand,
          severity: "warning",
          category: "lineups",
          title: "Incomplete lineup vs. " + hand + "HP",
          description:
            "Automatic selection will be used until a complete lineup is saved.",
          route: "lineups",
        });

        continue;
      }

      const unavailable = lineup.slots.filter(
        slot => !hitterIds.has(slot.playerId)
      );

      if (unavailable.length > 0) {
        add({
          id: "unavailable-hitters-" + hand,
          severity: "warning",
          category: "lineups",
          title: "Unavailable hitters vs. " + hand + "HP",
          description:
            String(unavailable.length) +
            " saved lineup assignments require replacements.",
          route: "lineups",
        });
      }
    }
  }

  if (
    playingSeason &&
    configuration?.pitchingManagement === "manual"
  ) {
    const rotation = configuration.startingRotation;

    if (rotation.length !== 5) {
      add({
        id: "incomplete-rotation",
        severity: "warning",
        category: "pitching",
        title: "Incomplete starting rotation",
        description:
          "Unassigned rotation spots will be filled automatically when possible.",
        route: "pitching",
      });
    }

    const unavailableStarters = rotation.filter(
      playerId => !pitcherIds.has(playerId)
    );

    if (unavailableStarters.length > 0) {
      add({
        id: "unavailable-starters",
        severity: "warning",
        category: "pitching",
        title: "Unavailable starting pitchers",
        description:
          String(unavailableStarters.length) +
          " saved rotation assignments require replacements.",
        route: "pitching",
      });
    }

    const unavailableRelievers =
      configuration.bullpen.filter(
        entry => !pitcherIds.has(entry.playerId)
      );

    if (unavailableRelievers.length > 0) {
      add({
        id: "unavailable-relievers",
        severity: "warning",
        category: "pitching",
        title: "Unavailable bullpen pitchers",
        description:
          String(unavailableRelievers.length) +
          " saved bullpen assignments are unavailable.",
        route: "pitching",
      });
    }
  }

  const severityOrder: Record<
    GMNotificationSeverity, number
  > = {
    critical: 0,
    warning: 1,
    info: 2,
  };

  return notifications.sort(
    (a, b) =>
      severityOrder[a.severity] -
      severityOrder[b.severity] ||
      a.id.localeCompare(b.id)
  );
}
