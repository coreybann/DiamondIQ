import { isMinorLeagueAssignmentEligible } from "./manageMinorLeagueAssignments";

import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import type {
  GMMinorLeagueLevel,
} from "./minorLeagueSimulationTypes";

import {
  getMinorLeaguePlayingDays,
} from "./minorLeagueCalendar";

import {
  projectMinorLeaguePerformance,
} from "./projectMinorLeaguePerformance";

import {
  createMinorLeagueRandom,
} from "./simulateMinorLeagueHitting";

export type GMMinorLeaguePlayingTime = {
  playerId: number;
  organizationId: number;
  level: GMMinorLeagueLevel;
  plateAppearances: number;
  pitchingOuts: number;
  started: boolean;
};

export function isMinorLeaguePlayerAvailable(
  universe: GMUniverse,
  player: GMPlayer
): boolean {
  if (
    !isMinorLeagueAssignmentEligible(player)
  ) {
    return false;
  }

  return !(
    universe.playerHealth?.injuries.some(
      injury =>
        injury.playerId === player.id &&
        injury.injuryDate <= universe.currentDate &&
        (
          injury.actualRecoveryDate === null ||
          injury.actualRecoveryDate > universe.currentDate
        )
    ) ?? false
  );
}

export function allocateMinorLeaguePlayingTime(
  universe: GMUniverse,
  organizationId: number,
  level: GMMinorLeagueLevel,
  franchiseSeed: string
): GMMinorLeaguePlayingTime[] {
  const playingDays = getMinorLeaguePlayingDays(
    universe.season,
    level
  );

  const dayIndex = playingDays.indexOf(
    universe.currentDate
  );

  if (dayIndex < 0) return [];

  const assignments =
    universe.minorLeagueSimulation?.assignments ?? [];

  const playerMap = new Map(
    universe.players.map(player => [player.id, player])
  );

  const roster = assignments
    .filter(
      assignment =>
        assignment.organizationId === organizationId &&
        assignment.level === level &&
        assignment.assignedDate <= universe.currentDate
    )
    .map(assignment =>
      playerMap.get(assignment.playerId)
    )
    .filter(
      (player): player is GMPlayer =>
        player !== undefined &&
        player.organizationId === organizationId
    )
    .sort((a, b) => a.id - b.id);

  const available = roster.filter(
    player =>
      isMinorLeaguePlayerAvailable(universe, player)
  );

  const random = createMinorLeagueRandom(
    [
      franchiseSeed,
      universe.season,
      universe.currentDate,
      organizationId,
      level,
      "playing-time",
    ].join(":")
  );

  const projections = new Map(
    roster.map(player => [
      player.id,
      projectMinorLeaguePerformance(player, level),
    ])
  );

  const results = new Map<
    number,
    GMMinorLeaguePlayingTime
  >();

  for (const player of available) {
    results.set(player.id, {
      playerId: player.id,
      organizationId,
      level,
      plateAppearances: 0,
      pitchingOuts: 0,
      started: false,
    });
  }

  const hitters = available
    .filter(player =>
      projections.get(player.id)?.hitting
    )
    .map(player => ({
      player,
      priority:
        projections.get(player.id)!.currentAbility +
        random() * 30,
    }))
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        a.player.id - b.player.id
    );

  const lineup = hitters.slice(0, 9);

  for (const { player } of lineup) {
    results.get(player.id)!.plateAppearances =
      3 + Math.floor(random() * 3);
  }

  for (const { player } of hitters.slice(9, 13)) {
    if (random() < 0.25) {
      results.get(player.id)!.plateAppearances =
        1 + Math.floor(random() * 2);
    }
  }

  const pitchers = roster.filter(
    player => projections.get(player.id)?.pitching
  );

  const starterPriority = (player: GMPlayer) => {
    const position = player.position.toUpperCase();

    if (position === "SP") return 2;
    if (["RP", "CP"].includes(position)) return 0;

    return 1;
  };

  const rotation = [...pitchers]
    .sort(
      (a, b) =>
        starterPriority(b) - starterPriority(a) ||
        projections.get(b.id)!.currentAbility -
          projections.get(a.id)!.currentAbility ||
        a.id - b.id
    )
    .slice(0, 5);

  const rotationIds = new Set(
    rotation.map(player => player.id)
  );

  let remainingOuts = 27;

  if (rotation.length > 0) {
    const scheduledStarter =
      rotation[dayIndex % rotation.length];

    const starter =
      results.get(scheduledStarter.id);

    // Do not force an injured starter to pitch.
    if (starter) {
      starter.started = true;

      starter.pitchingOuts =
        12 + Math.floor(random() * 10);

      remainingOuts -= starter.pitchingOuts;
    }
  }

  const bullpen = available
    .filter(
      player =>
        projections.get(player.id)?.pitching &&
        !rotationIds.has(player.id)
    )
    .map(player => ({
      player,
      priority: random(),
    }))
    .sort((a, b) => b.priority - a.priority);

  for (const { player } of bullpen) {
    if (remainingOuts <= 0) break;

    const outs = Math.min(
      remainingOuts,
      3 + Math.floor(random() * 4)
    );

    results.get(player.id)!.pitchingOuts = outs;
    remainingOuts -= outs;
  }

  return [...results.values()]
    .filter(
      result =>
        result.plateAppearances > 0 ||
        result.pitchingOuts > 0
    )
    .sort((a, b) => a.playerId - b.playerId);
}
