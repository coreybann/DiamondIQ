import {
  shouldUseManualManagementConfiguration,
} from "./resolveManagementConfiguration";

import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMBullpenAssignment,
} from "./teamLineupTypes";

export type GMResolvedPitchingStaff = {
  startingRotation: number[];
  bullpen: GMBullpenAssignment[];
  unavailablePitcherIds: number[];
  replacementStarterIds: number[];
  manualManagement: boolean;
};

export function resolveTeamPitchingStaff(
  universe: GMUniverse,
  teamId: number,
  automaticRotation: readonly number[],
  automaticBullpen: readonly number[],
  unavailablePitcherIds: ReadonlySet<number> = new Set()
): GMResolvedPitchingStaff {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    throw new Error("Unknown pitching organization.");
  }

  const members = new Set(team.playerIds);

  const eligible = new Set(
    universe.players.filter(player =>
      player.organizationId === teamId &&
      members.has(player.id) &&
      player.rosterStatus === "active" &&
      player.onActiveRoster &&
      player.onFortyMan &&
      ["P", "SP", "RP", "CP"].includes(
        player.position.toUpperCase()
      ) &&
      !unavailablePitcherIds.has(player.id)
    ).map(player => player.id)
  );

  const configuration =
    universe.teamLineupConfigurations?.find(
      entry => entry.teamId === teamId
    );

  const manualManagement =
    shouldUseManualManagementConfiguration(
      universe,
      teamId,
      "pitchingManagement",
      configuration?.pitchingManagement === "manual"
    );

  const preferredRotation = manualManagement
    ? configuration!.startingRotation
    : automaticRotation;

  const preferredBullpen = manualManagement
    ? configuration!.bullpen
    : [];

  const unavailable = new Set<number>();

  for (const playerId of [
    ...preferredRotation,
    ...preferredBullpen.map(entry => entry.playerId),
  ]) {
    if (!eligible.has(playerId)) {
      unavailable.add(playerId);
    }
  }

  const startingRotation: number[] = [];
  const replacementStarterIds: number[] = [];

  const preferred = new Set(
    preferredRotation.filter(id => eligible.has(id))
  );

  const reservedRelievers = new Set(
    preferredBullpen.map(entry => entry.playerId)
  );

  const candidates = [...new Set([
    ...automaticRotation,
    ...automaticBullpen,
    ...eligible,
  ])].filter(id => eligible.has(id));

  const orderedCandidates = [
    ...candidates.filter(id => !reservedRelievers.has(id)),
    ...candidates.filter(id => reservedRelievers.has(id)),
  ];

  for (let index = 0; index < 5; index++) {
    const requested = preferredRotation[index];

    if (
      requested !== undefined &&
      eligible.has(requested) &&
      !startingRotation.includes(requested)
    ) {
      startingRotation.push(requested);
      continue;
    }

    const replacement = orderedCandidates.find(id =>
      !startingRotation.includes(id) &&
      !preferred.has(id)
    );

    if (replacement === undefined) {
      continue;
    }

    startingRotation.push(replacement);
    replacementStarterIds.push(replacement);
  }

  if (startingRotation.length !== 5) {
    throw new Error(
      "Insufficient available pitchers for starting rotation."
    );
  }

  const used = new Set(startingRotation);
  const bullpen: GMBullpenAssignment[] = [];

  for (const assignment of [...preferredBullpen].sort(
    (a, b) => a.priority - b.priority
  )) {
    if (
      !eligible.has(assignment.playerId) ||
      used.has(assignment.playerId)
    ) {
      continue;
    }

    bullpen.push({
      ...assignment,
      priority: bullpen.length + 1,
    });

    used.add(assignment.playerId);
  }

  for (const playerId of [
    ...automaticBullpen,
    ...automaticRotation,
    ...eligible,
  ]) {
    if (
      !eligible.has(playerId) ||
      used.has(playerId)
    ) {
      continue;
    }

    bullpen.push({
      playerId,
      role: "middle-relief",
      priority: bullpen.length + 1,
    });

    used.add(playerId);
  }

  return {
    startingRotation,
    bullpen,
    unavailablePitcherIds: [...unavailable],
    replacementStarterIds,
    manualManagement,
  };
}
