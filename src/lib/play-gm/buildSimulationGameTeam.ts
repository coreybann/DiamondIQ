import {
  resolveTeamBattingLineup,
} from "./resolveTeamBattingLineup";

import type {
  GMLineupOpponentHand,
} from "./teamLineupTypes";

import { resolveTeamPitchingStaff } from "./resolveTeamPitchingStaff";

import {
  applySimulationDevelopment,
} from "./applySimulationDevelopment";

import { applySimulationFatigue } from "./applySimulationFatigue";
import type {
  GMUniverse,
  GMPlayer,
} from "./universeTypes";

import type {
  GMScheduledGame,
} from "./gameSimulationTypes";

import type {
  GMGameTeamInput,
} from "./simulateBaseballGame";

import {
  getSimulationPerformanceProfile,
  type GMLeaguePerformanceProfiles,
} from "./loadSimulationPerformanceProfiles";

export function buildSimulationGameTeam(
  universe: GMUniverse,
  game: GMScheduledGame,
  teamId: number,
  profiles: GMLeaguePerformanceProfiles,
  opponentHand?: GMLineupOpponentHand
): GMGameTeamInput {
  profiles = applySimulationDevelopment(universe, profiles);
  profiles = applySimulationFatigue(universe, profiles);

  const team = universe.teams.find(
    team => team.id === teamId
  );

  if (!team) {
    throw new Error("Unknown simulation team.");
  }

  if (
    game.homeTeamId !== teamId &&
    game.awayTeamId !== teamId
  ) {
    throw new Error("Team is not participating in game.");
  }

  if (game.season !== universe.season) {
    throw new Error("Game belongs to another season.");
  }

  const spring = game.gameType === "spring-training";

  const camp = universe.springTraining?.camps.find(
    camp => camp.teamId === teamId
  );

  const eligible = universe.players.filter(player => {
    if (
      player.organizationId !== teamId ||
      !team.playerIds.includes(player.id) ||
      ["injured", "free-agent", "designated-for-assignment"]
        .includes(player.rosterStatus) ||
      universe.dfaRecords?.some(record =>
        record.playerId === player.id &&
        record.resolvedDate === null
      )
    ) {
      return false;
    }

    if (spring) {
      return camp?.roster.some(entry =>
        entry.playerId === player.id &&
        (
          entry.status === "in-camp" ||
          entry.status === "opening-day-roster"
        )
      ) ?? false;
    }

    return (
      player.onActiveRoster &&
      player.onFortyMan &&
      player.rosterStatus === "active"
    );
  });

  function isPitcher(player: GMPlayer): boolean {
    return ["P", "SP", "RP", "CP"]
      .includes(player.position.toUpperCase());
  }

  function hittingProfile(player: GMPlayer) {
    return getSimulationPerformanceProfile(
      profiles, player.id, "hitting"
    );
  }

  function pitchingProfile(player: GMPlayer) {
    return getSimulationPerformanceProfile(
      profiles, player.id, "pitching"
    );
  }

  function hittingScore(player: GMPlayer): number {
    const rates = hittingProfile(player).rates;

    return (
      rates.walk * 0.69 +
      rates["hit-by-pitch"] * 0.72 +
      rates.single * 0.88 +
      rates.double * 1.25 +
      rates.triple * 1.58 +
      rates["home-run"] * 2.01
    );
  }

  function pitchingScore(player: GMPlayer): number {
    const rates = pitchingProfile(player).rates;

    return (
      rates.strikeout * 0.35 -
      rates.walk * 0.69 -
      rates["hit-by-pitch"] * 0.72 -
      rates.single * 0.88 -
      rates.double * 1.25 -
      rates.triple * 1.58 -
      rates["home-run"] * 2.01
    );
  }

  const hitters = eligible
    .filter(player => !isPitcher(player))
    .sort((a, b) =>
      hittingScore(b) - hittingScore(a) ||
      a.id - b.id
    );

  const pitchers = eligible
    .filter(isPitcher)
    .sort((a, b) =>
      pitchingScore(b) - pitchingScore(a) ||
      a.id - b.id
    );

  if (hitters.length < 9) {
    throw new Error(
      team.name + " has fewer than nine eligible hitters."
    );
  }

  if (pitchers.length < 5) {
    throw new Error(
      team.name + " has fewer than five eligible pitchers."
    );
  }

  const teamName = team.name;

  const manualBatting =
    opponentHand !== undefined &&
    universe.teamLineupConfigurations?.some(
      entry =>
        entry.teamId === teamId &&
        entry.lineupManagement === "manual" &&
        entry.battingLineups.some(
          lineup =>
            lineup.opponentHand === opponentHand &&
            lineup.slots.length === 9
        )
    );

  let selected: GMPlayer[] = [];

  if (manualBatting && opponentHand) {
    const eligibleHitterIds = new Set(
      hitters.map(player => player.id)
    );

    const unavailableHitterIds = new Set(
      universe.players.filter(
        player =>
          player.organizationId === teamId &&
          !eligibleHitterIds.has(player.id)
      ).map(player => player.id)
    );

    const resolved = resolveTeamBattingLineup(
      universe,
      teamId,
      opponentHand,
      [],
      unavailableHitterIds,
      spring
    );

    const hitterById = new Map(
      hitters.map(player => [player.id, player])
    );

    selected = resolved.slots.map(
      slot => hitterById.get(slot.playerId)!
    );
  } else {
    const defensivePositions = [
      ["C"],
      ["1B"],
      ["2B"],
      ["3B"],
      ["SS"],
      ["CF", "OF"],
      ["LF", "OF", "CF", "RF"],
      ["RF", "OF", "CF", "LF"],
    ];

    const unfilledPositions: string[][] = [];

    // Prioritize natural defensive positions.
    for (const accepted of defensivePositions) {
      const player = hitters.find(player =>
        !selected.some(row => row.id === player.id) &&
        accepted.includes(player.position.toUpperCase())
      );

      if (player) {
        selected.push(player);
      } else {
        unfilledPositions.push(accepted);
      }
    }

    // Emergency replacements prevent positional shortages
    // from blocking otherwise playable games.
    for (const position of unfilledPositions) {
      const player = hitters.find(player =>
        !selected.some(row => row.id === player.id)
      );

      if (!player) {
        throw new Error(
          teamName + " has insufficient eligible hitters for " +
          position[0] + "."
        );
      }

      selected.push(player);
    }

    const designatedHitter = hitters.find(player =>
      !selected.some(row => row.id === player.id)
    );

    if (!designatedHitter) {
      throw new Error("No eligible designated hitter.");
    }

    selected.push(designatedHitter);

    selected.sort((a, b) =>
      hittingScore(b) - hittingScore(a) ||
      a.id - b.id
    );
  }

  const rotation = [...pitchers]
    .sort((a, b) => {
      function rolePriority(player: GMPlayer): number {
        const position = player.position.toUpperCase();

        if (position === "SP") return 0;
        if (position === "P") return 1;
        return 2;
      }

      return (
        rolePriority(a) - rolePriority(b) ||
        pitchingScore(b) - pitchingScore(a) ||
        a.id - b.id
      );
    })
    .slice(0, 5);

  const previousGames =
    universe.gameSimulation?.games.filter(candidate =>
      candidate.id !== game.id &&
      candidate.gameType === game.gameType &&
      candidate.status === "completed" &&
      (
        candidate.homeTeamId === teamId ||
        candidate.awayTeamId === teamId
      ) &&
      (
        candidate.date < game.date ||
        (
          candidate.date === game.date &&
          candidate.gameNumber < game.gameNumber
        )
      )
    ).length ?? 0;

  const rotationIds = new Set(
    rotation.map(player => player.id)
  );

  const automaticBullpen = pitchers.filter(
    player => !rotationIds.has(player.id)
  );

  const manualPitching =
    !spring &&
    universe.teamLineupConfigurations?.some(
      entry =>
        entry.teamId === teamId &&
        entry.pitchingManagement === "manual"
    );

  let effectiveRotation = rotation;
  let bullpen = automaticBullpen;

  if (manualPitching) {
    const eligiblePitcherIds = new Set(
      pitchers.map(player => player.id)
    );

    const unavailablePitcherIds = new Set(
      universe.players.filter(
        player =>
          player.organizationId === teamId &&
          !eligiblePitcherIds.has(player.id)
      ).map(player => player.id)
    );

    const resolved = resolveTeamPitchingStaff(
      universe,
      teamId,
      rotation.map(player => player.id),
      automaticBullpen.map(player => player.id),
      unavailablePitcherIds
    );

    const pitcherById = new Map(
      pitchers.map(player => [player.id, player])
    );

    effectiveRotation = resolved.startingRotation.map(
      playerId => pitcherById.get(playerId)!
    );

    bullpen = resolved.bullpen.map(
      assignment => pitcherById.get(assignment.playerId)!
    );
  }

  const starter = effectiveRotation[
    previousGames % effectiveRotation.length
  ];

  return {
    teamId,
    lineup: selected.map(hittingProfile),
    startingPitcher: pitchingProfile(starter),
    bullpen: bullpen.map(pitchingProfile),
  };
}

export function buildSimulationGameMatchup(
  universe: GMUniverse,
  game: GMScheduledGame,
  profiles: GMLeaguePerformanceProfiles
): {
  home: GMGameTeamInput;
  away: GMGameTeamInput;
} {
  // Initial preparation determines the actual starting
  // pitchers. A provisional hand permits manual lineups
  // even when automatic positional selection is incomplete.
  const home = buildSimulationGameTeam(
    universe, game, game.homeTeamId, profiles, "R"
  );

  const away = buildSimulationGameTeam(
    universe, game, game.awayTeamId, profiles, "R"
  );

  function starterHand(
    playerId: number
  ): GMLineupOpponentHand {
    const player = universe.players.find(
      entry => entry.id === playerId
    );

    return player?.throws.toUpperCase() === "L"
      ? "L"
      : "R";
  }

  const homeOpponentHand = starterHand(
    away.startingPitcher.playerId
  );

  const awayOpponentHand = starterHand(
    home.startingPitcher.playerId
  );

  return {
    home: homeOpponentHand === "R"
      ? home
      : buildSimulationGameTeam(
          universe,
          game,
          game.homeTeamId,
          profiles,
          homeOpponentHand
        ),
    away: awayOpponentHand === "R"
      ? away
      : buildSimulationGameTeam(
          universe,
          game,
          game.awayTeamId,
          profiles,
          awayOpponentHand
        ),
  };
}
