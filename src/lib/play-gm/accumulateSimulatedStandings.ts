import type {
  GMScheduledGame,
} from "./gameSimulationTypes";

export type GMTeamSeasonRecord = {
  teamId: number;
  wins: number;
  losses: number;
  runsScored: number;
  runsAllowed: number;
  homeWins: number;
  homeLosses: number;
  awayWins: number;
  awayLosses: number;
  streak: number;
  lastTen: ("W" | "L")[];
};

export type GMSimulatedStandings = {
  season: number;
  processedGameIds: string[];
  teams: GMTeamSeasonRecord[];
};

export function createSimulatedStandings(
  season: number,
  teamIds: readonly number[]
): GMSimulatedStandings {
  if (!Number.isInteger(season) || season < 1900) {
    throw new Error("Invalid standings season.");
  }

  if (
    teamIds.length !== 30 ||
    new Set(teamIds).size !== 30 ||
    teamIds.some(id =>
      !Number.isSafeInteger(id) || id <= 0
    )
  ) {
    throw new Error("Standings require 30 unique teams.");
  }

  return {
    season,
    processedGameIds: [],
    teams: teamIds.map(teamId => ({
      teamId,
      wins: 0,
      losses: 0,
      runsScored: 0,
      runsAllowed: 0,
      homeWins: 0,
      homeLosses: 0,
      awayWins: 0,
      awayLosses: 0,
      streak: 0,
      lastTen: [],
    })),
  };
}

export function accumulateSimulatedStandings(
  standings: GMSimulatedStandings,
  game: GMScheduledGame
): GMSimulatedStandings {
  if (game.season !== standings.season) {
    throw new Error("Game belongs to another season.");
  }

  if (game.gameType !== "regular-season") {
    return standings;
  }

  if (game.status !== "completed" || !game.result) {
    throw new Error("Game has not been completed.");
  }

  if (standings.processedGameIds.includes(game.id)) {
    return standings;
  }

  const result = game.result;

  if (
    !Number.isSafeInteger(result.homeRuns) ||
    !Number.isSafeInteger(result.awayRuns) ||
    result.homeRuns < 0 ||
    result.awayRuns < 0 ||
    result.homeRuns === result.awayRuns
  ) {
    throw new Error("Invalid regular-season score.");
  }

  if (game.homeTeamId === game.awayTeamId) {
    throw new Error("Invalid standings matchup.");
  }

  const homeWon = result.homeRuns > result.awayRuns;

  const winner = homeWon
    ? game.homeTeamId
    : game.awayTeamId;

  const loser = homeWon
    ? game.awayTeamId
    : game.homeTeamId;

  if (
    result.winningTeamId !== winner ||
    result.losingTeamId !== loser
  ) {
    throw new Error("Game winner does not match score.");
  }

  const next = structuredClone(standings);

  const home = next.teams.find(
    team => team.teamId === game.homeTeamId
  );

  const away = next.teams.find(
    team => team.teamId === game.awayTeamId
  );

  if (!home || !away) {
    throw new Error("Unknown standings organization.");
  }

  function update(
    team: GMTeamSeasonRecord,
    won: boolean,
    isHome: boolean,
    runsScored: number,
    runsAllowed: number
  ) {
    team.runsScored += runsScored;
    team.runsAllowed += runsAllowed;

    if (won) {
      team.wins++;

      if (isHome) team.homeWins++;
      else team.awayWins++;

      team.streak = team.streak > 0
        ? team.streak + 1
        : 1;
    } else {
      team.losses++;

      if (isHome) team.homeLosses++;
      else team.awayLosses++;

      team.streak = team.streak < 0
        ? team.streak - 1
        : -1;
    }

    team.lastTen.push(won ? "W" : "L");
    team.lastTen = team.lastTen.slice(-10);
  }

  update(
    home,
    homeWon,
    true,
    result.homeRuns,
    result.awayRuns
  );

  update(
    away,
    !homeWon,
    false,
    result.awayRuns,
    result.homeRuns
  );

  next.processedGameIds.push(game.id);

  return next;
}

export function calculateTeamStanding(
  team: GMTeamSeasonRecord
) {
  const games = team.wins + team.losses;

  return {
    ...team,
    games,
    winningPercentage: games > 0
      ? team.wins / games
      : null,
    runDifferential:
      team.runsScored - team.runsAllowed,
    streakLabel: team.streak === 0
      ? "-"
      : (team.streak > 0 ? "W" : "L") +
        Math.abs(team.streak),
    lastTenWins:
      team.lastTen.filter(result => result === "W").length,
    lastTenLosses:
      team.lastTen.filter(result => result === "L").length,
  };
}

export function rankSimulatedStandings(
  standings: GMSimulatedStandings,
  teamIds?: readonly number[]
) {
  const selected = teamIds
    ? new Set(teamIds)
    : null;

  const ranked = standings.teams
    .filter(team =>
      !selected || selected.has(team.teamId)
    )
    .map(calculateTeamStanding)
    .sort((a, b) =>
      (b.winningPercentage ?? 0) -
      (a.winningPercentage ?? 0) ||
      b.runDifferential - a.runDifferential ||
      a.teamId - b.teamId
    );

  const leader = ranked[0];

  return ranked.map(team => ({
    ...team,
    gamesBehind: leader
      ? (
          leader.wins - team.wins +
          team.losses - leader.losses
        ) / 2
      : 0,
  }));
}
