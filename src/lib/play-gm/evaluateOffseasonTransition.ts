import type {
  GMUniverse,
} from "./universeTypes";

export type GMOffseasonTransitionBlocker =
  | "invalid-calendar"
  | "invalid-season"
  | "regular-season-incomplete"
  | "postseason-incomplete"
  | "season-archive-required"
  | "archive-mismatch"
  | "offseason-not-started";

export type GMOffseasonTransitionEligibility = {
  eligible: boolean;
  currentSeason: number;
  nextSeason: number | null;
  postseasonCompletedDate: string | null;
  offseasonStartDate: string | null;
  transitionDate: string | null;
  blockers: GMOffseasonTransitionBlocker[];
};

function validDate(value: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(
    `${value}T00:00:00.000Z`
  );

  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function getOffseasonStartDate(
  postseasonCompletedDate: string
): string {
  if (!validDate(postseasonCompletedDate)) {
    throw new Error("Invalid postseason completion date.");
  }

  const date = new Date(
    `${postseasonCompletedDate}T00:00:00.000Z`
  );

  date.setUTCDate(date.getUTCDate() + 1);

  const result = date.toISOString().slice(0, 10);

  if (!validDate(result)) {
    throw new Error("Unsupported offseason calendar date.");
  }

  return result;
}

export function evaluateOffseasonTransition(
  universe: GMUniverse,
  transitionDate: string
): GMOffseasonTransitionEligibility {
  const blockers: GMOffseasonTransitionBlocker[] = [];

  const validSeason =
    Number.isSafeInteger(universe.season) &&
    universe.season >= 2022 &&
    universe.season < 9999;

  if (!validSeason) {
    blockers.push("invalid-season");
  }

  const nextSeason =
    validSeason ? universe.season + 1 : null;

  const calendarValid =
    validDate(universe.currentDate) &&
    validDate(transitionDate) &&
    transitionDate >= universe.currentDate;

  if (!calendarValid) {
    blockers.push("invalid-calendar");
  }

  const simulation = universe.gameSimulation;

  const regularGames =
    simulation?.games.filter(
      game => game.gameType === "regular-season"
    ) ?? [];

  const regularSeasonComplete =
    simulation?.season === universe.season &&
    simulation.simulatedStandings?.season === universe.season &&
    regularGames.length === 2430 &&
    new Set(
      regularGames.map(game => game.id)
    ).size === 2430 &&
    regularGames.every(
      game =>
        game.season === universe.season &&
        game.status === "completed" &&
        game.result !== null &&
        validDate(game.result.completedDate) &&
        game.result.completedDate <= universe.currentDate
    );

  if (!regularSeasonComplete) {
    blockers.push("regular-season-incomplete");
  }

  const postseason = universe.postseason;

  const postseasonComplete =
    postseason?.season === universe.season &&
    postseason.status === "completed" &&
    postseason.currentRound === null &&
    postseason.completedDate !== null &&
    validDate(postseason.completedDate) &&
    postseason.completedDate <= universe.currentDate &&
    postseason.completedDate.startsWith(
      `${universe.season}-`
    ) &&
    postseason.worldSeriesChampionTeamId !== null &&
    postseason.worldSeriesRunnerUpTeamId !== null &&
    postseason.americanLeagueChampionTeamId !== null &&
    postseason.nationalLeagueChampionTeamId !== null &&
    postseason.series.length === 11 &&
    postseason.series.every(
      series => series.status === "completed"
    );

  if (!postseasonComplete) {
    blockers.push("postseason-incomplete");
  }

  const postseasonCompletedDate =
    postseasonComplete
      ? postseason!.completedDate
      : null;

  const offseasonStartDate =
    postseasonCompletedDate
      ? getOffseasonStartDate(
          postseasonCompletedDate
        )
      : null;

  const archives =
    universe.seasonHistory?.archives.filter(
      archive => archive.season === universe.season
    ) ?? [];

  if (archives.length === 0) {
    blockers.push("season-archive-required");
  } else {
    const archive = archives[0];

    if (
      archives.length !== 1 ||
      universe.seasonHistory?.modelVersion !== 1 ||
      archive.modelVersion !== 1 ||
      archive.postseasonCompletedDate !==
        postseasonCompletedDate ||
      archive.worldSeriesChampionTeamId !==
        postseason?.worldSeriesChampionTeamId ||
      archive.worldSeriesRunnerUpTeamId !==
        postseason?.worldSeriesRunnerUpTeamId ||
      archive.americanLeagueChampionTeamId !==
        postseason?.americanLeagueChampionTeamId ||
      archive.nationalLeagueChampionTeamId !==
        postseason?.nationalLeagueChampionTeamId ||
      archive.standings.season !== universe.season ||
      !validDate(archive.archivedDate) ||
      archive.archivedDate > universe.currentDate ||
      archive.archivedDate <
        archive.postseasonCompletedDate
    ) {
      blockers.push("archive-mismatch");
    }
  }

  if (
    offseasonStartDate &&
    transitionDate < offseasonStartDate
  ) {
    blockers.push("offseason-not-started");
  }

  if (
    calendarValid &&
    nextSeason !== null &&
    Number(transitionDate.slice(0, 4)) > nextSeason &&
    !blockers.includes("invalid-calendar")
  ) {
    blockers.push("invalid-calendar");
  }

  return {
    eligible: blockers.length === 0,
    currentSeason: universe.season,
    nextSeason,
    postseasonCompletedDate,
    offseasonStartDate,
    transitionDate:
      calendarValid ? transitionDate : null,
    blockers,
  };
}
