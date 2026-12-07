import type {
  GMUniverse,
} from "./universeTypes";

import type {
  GMPostseasonLeague,
  GMPostseasonQualifier,
} from "./postseasonTypes";

import {
  initializePostseason,
} from "./initializePostseason";

import {
  evaluatePostseasonQualification,
  comparePostseasonRecords,
} from "./evaluatePostseasonQualification";

import type {
  GMPostseasonQualificationRecord,
} from "./evaluatePostseasonQualification";

export function seedPostseasonTeams(
  records: readonly GMPostseasonQualificationRecord[]
): GMPostseasonQualifier[] {
  const qualification =
    evaluatePostseasonQualification(records);

  const qualifiers: GMPostseasonQualifier[] = [];

  for (const league of ["AL", "NL"] as const) {
    const divisionWinners =
      qualification.divisionWinners
        .filter(team => team.league === league)
        .sort(comparePostseasonRecords);

    const wildCards =
      qualification.wildCards
        .filter(team => team.league === league)
        .sort(comparePostseasonRecords);

    const seeded = [
      ...divisionWinners,
      ...wildCards,
    ];

    seeded.forEach((team, index) => {
      qualifiers.push({
        teamId: team.teamId,
        league,
        divisionId: team.divisionId,
        seed: index + 1,
        qualification: team.qualification,
        regularSeasonWins: team.wins,
        regularSeasonLosses: team.losses,
        eliminated: false,
        eliminatedRound: null,
      });
    });
  }

  return qualifiers;
}

export function getPostseasonFirstRoundByes(
  qualifiers: readonly GMPostseasonQualifier[],
  league: GMPostseasonLeague
): GMPostseasonQualifier[] {
  if (league !== "AL" && league !== "NL") {
    throw new Error("Invalid postseason league.");
  }

  const teams = qualifiers.filter(
    team => team.league === league
  );

  if (
    teams.length !== 6 ||
    new Set(
      teams.map(team => team.teamId)
    ).size !== 6 ||
    new Set(
      teams.map(team => team.seed)
    ).size !== 6 ||
    teams.some(team =>
      !Number.isInteger(team.seed) ||
      team.seed < 1 ||
      team.seed > 6 ||
      team.qualification !== (
        team.seed <= 3
          ? "division-winner"
          : "wild-card"
      )
    )
  ) {
    throw new Error("Invalid postseason seeding.");
  }

  return teams
    .filter(team => team.seed <= 2)
    .sort((a, b) => a.seed - b.seed);
}

export function initializePostseasonQualification(
  universe: GMUniverse
): GMUniverse {
  const current = initializePostseason(universe);

  const postseason = current.postseason!;

  if (
    postseason.status !== "awaiting-qualification"
  ) {
    return current;
  }

  const simulation = current.gameSimulation;

  if (
    !simulation ||
    simulation.season !== current.season ||
    !simulation.simulatedStandings ||
    simulation.simulatedStandings.season !==
      current.season
  ) {
    throw new Error(
      "Current simulated regular-season standings required."
    );
  }

  const regularSeasonGames =
    simulation.games.filter(
      game => game.gameType === "regular-season"
    );

  if (
    regularSeasonGames.length !== 2430 ||
    new Set(
      regularSeasonGames.map(game => game.id)
    ).size !== 2430 ||
    regularSeasonGames.some(
      game =>
        game.status !== "completed" ||
        game.result === null ||
        game.season !== current.season ||
        game.date > current.currentDate ||
        game.result.completedDate >
          current.currentDate
    )
  ) {
    throw new Error(
      "Regular-season games must be completed before postseason qualification."
    );
  }

  const standings =
    simulation.simulatedStandings;

  const processedIds = new Set(
    standings.processedGameIds
  );

  if (
    regularSeasonGames.some(
      game => !processedIds.has(game.id)
    )
  ) {
    throw new Error(
      "Regular-season standings are missing completed games."
    );
  }

  const organizationIds = new Set(
    current.teams.map(team => team.id)
  );

  if (
    standings.teams.some(
      team => !organizationIds.has(team.teamId)
    )
  ) {
    throw new Error(
      "Standings do not match franchise organizations."
    );
  }

  const qualifiers = seedPostseasonTeams(
    standings.teams
  );

  return {
    ...current,
    postseason: {
      ...postseason,
      status: "qualified",
      qualifiers,
    },
  };
}
