import type { GMUniverse } from "./universeTypes";

export function finalizeOpeningDayRoster(
  universe: GMUniverse,
  teamId: number
): GMUniverse {
  const spring = universe.springTraining;

  if (
    !spring ||
    spring.season !== universe.season ||
    spring.status !== "active" ||
    universe.currentDate < spring.startDate ||
    universe.currentDate > spring.endDate
  ) {
    throw new Error("Opening Day roster finalization is unavailable.");
  }

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const camp = spring.camps.find(
    entry => entry.teamId === teamId
  );

  if (!team || !camp) {
    throw new Error("Invalid organization or spring training camp.");
  }

  if (camp.openingDayRosterFinalized) {
    return universe;
  }

  const players = universe.players.filter(
    player => player.organizationId === teamId
  );

  const fortyMan = players.filter(
    player => player.onFortyMan
  );

  const active = players.filter(
    player => player.onActiveRoster
  );

  if (fortyMan.length > 40) {
    throw new Error("Organization exceeds the 40-man roster limit.");
  }

  if (active.length !== 26) {
    throw new Error(
      "Opening Day roster requires 26 active players. Current: " +
      active.length
    );
  }

  const pendingDFA = new Set(
    (universe.dfaRecords ?? [])
      .filter(record => record.resolvedDate === null)
      .map(record => record.playerId)
  );

  const activeIds = new Set(
    active.map(player => player.id)
  );

  if (activeIds.size !== active.length) {
    throw new Error("Duplicate active roster players detected.");
  }

  for (const player of active) {
    if (
      !team.playerIds.includes(player.id) ||
      !player.onFortyMan ||
      player.rosterStatus !== "active" ||
      pendingDFA.has(player.id)
    ) {
      throw new Error(
        player.name + " has an invalid active roster assignment."
      );
    }

    const entry = camp.roster.find(
      entry => entry.playerId === player.id
    );

    if (
      !entry ||
      entry.teamId !== teamId ||
      entry.status !== "in-camp"
    ) {
      throw new Error(
        player.name + " requires spring training roster review."
      );
    }
  }

  const pitchers = active.filter(player =>
    ["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    )
  );

  if (pitchers.length > 13) {
    throw new Error("Opening Day roster exceeds the pitcher limit.");
  }

  const unresolved = camp.roster.filter(
    entry =>
      entry.status === "in-camp" &&
      !activeIds.has(entry.playerId) &&
      players.some(player =>
        player.id === entry.playerId &&
        player.rosterStatus !== "injured"
      )
  );

  if (unresolved.length > 0) {
    throw new Error(
      unresolved.length +
      " camp players still require roster decisions."
    );
  }

  return {
    ...universe,
    springTraining: {
      ...spring,
      camps: spring.camps.map(entry =>
        entry.teamId === teamId
          ? {
              ...entry,
              openingDayRosterFinalized: true,
              roster: entry.roster.map(player =>
                activeIds.has(player.playerId)
                  ? {
                      ...player,
                      status: "opening-day-roster" as const,
                      decisionDate: universe.currentDate,
                    }
                  : player
              ),
            }
          : entry
      ),
    },
  };
}
