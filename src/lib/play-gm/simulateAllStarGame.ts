import type {
  GMAwardLeague,
  GMAllStarState,
  GMAllStarSelection,
  GMAllStarGameResult,
} from "./awardsTypes";

import type {
  GMAllStarCandidate,
} from "./selectAllStarPlayers";

import {
  createSimulationRandom,
} from "./simulationRandom";

export type GMAllStarGameInput = {
  state: GMAllStarState;
  candidates: readonly GMAllStarCandidate[];
  seed: string;
  currentDate: string;
};

function validateDate(value: string): void {
  const date = new Date(value);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Invalid All-Star Game date.");
  }
}

export function simulateAllStarGame(
  input: GMAllStarGameInput
): GMAllStarState {
  const state = input.state;

  if (state.status === "completed") {
    if (!state.result) {
      throw new Error("Completed All-Star Game lacks result.");
    }

    return structuredClone(state);
  }

  if (
    state.status !== "rosters-finalized" ||
    state.result !== null ||
    state.gameDate === null ||
    !input.seed.trim() ||
    !Number.isSafeInteger(state.season) ||
    state.season <= 0
  ) {
    throw new Error("All-Star Game is not ready.");
  }

  validateDate(state.gameDate);
  validateDate(input.currentDate);

  if (
    input.currentDate < state.gameDate ||
    Number(state.gameDate.slice(0, 4)) !== state.season
  ) {
    throw new Error("All-Star Game date has not arrived.");
  }

  const active = state.selections.filter(
    row => row.status === "selected"
  );

  const selectedIds = new Set<number>();

  for (const row of active) {
    if (selectedIds.has(row.playerId)) {
      throw new Error("Duplicate All-Star roster player.");
    }

    selectedIds.add(row.playerId);
  }

  const performance = new Map<
    string,
    GMAllStarCandidate
  >();

  for (const candidate of input.candidates) {
    const key =
      candidate.league + ":" +
      candidate.playerId + ":" +
      candidate.role;

    if (
      performance.has(key) ||
      !Number.isFinite(candidate.score)
    ) {
      throw new Error("Invalid All-Star performance data.");
    }

    performance.set(key, candidate);
  }

  function getPerformance(
    row: GMAllStarSelection
  ): number {
    const role =
      row.role === "pitcher"
        ? "pitcher"
        : "hitter";

    const key =
      row.league + ":" +
      row.playerId + ":" +
      role;

    const candidate = performance.get(key);

    if (
      !candidate ||
      candidate.teamId !== row.teamId
    ) {
      throw new Error(
        "Missing All-Star roster performance data."
      );
    }

    return candidate.score;
  }

  function getRoster(league: GMAwardLeague) {
    const roster = active.filter(
      row => row.league === league
    );

    const starters = roster.filter(
      row => row.role === "starter"
    );

    const pitchers = roster.filter(
      row => row.role === "pitcher"
    );

    const hitters = roster.filter(
      row => row.role !== "pitcher"
    );

    if (
      roster.length > 32 ||
      starters.length !== 9 ||
      pitchers.length === 0
    ) {
      throw new Error("Invalid All-Star Game roster.");
    }

    const requiredPositions = [
      "C", "1B", "2B", "3B",
      "SS", "OF", "DH",
    ] as const;

    for (const position of requiredPositions) {
      const count = starters.filter(
        row => row.position === position
      ).length;

      if (count !== (position === "OF" ? 3 : 1)) {
        throw new Error(
          "Invalid All-Star starting lineup."
        );
      }
    }

    const hittingStrength =
      hitters.reduce(
        (sum, row) => sum + getPerformance(row),
        0
      ) / hitters.length;

    const pitchingStrength =
      pitchers.reduce(
        (sum, row) => sum + getPerformance(row),
        0
      ) / pitchers.length;

    return {
      roster,
      hittingStrength,
      pitchingStrength,
    };
  }

  const al = getRoster("AL");
  const nl = getRoster("NL");

  const random = createSimulationRandom([
    input.seed,
    state.season,
    state.gameDate,
    "all-star-game",
  ].join(":"));

  function clamp(
    value: number,
    minimum: number,
    maximum: number
  ): number {
    return Math.max(
      minimum,
      Math.min(maximum, value)
    );
  }

  const hittingScale = Math.max(
    1,
    Math.abs(al.hittingStrength),
    Math.abs(nl.hittingStrength)
  );

  const pitchingScale = Math.max(
    1,
    Math.abs(al.pitchingStrength),
    Math.abs(nl.pitchingStrength)
  );

  const alAdvantage =
    (al.hittingStrength -
      nl.hittingStrength) / hittingScale +
    (al.pitchingStrength -
      nl.pitchingStrength) / pitchingScale;

  const alExpectedRuns = clamp(
    4.2 + alAdvantage * 1.5,
    1.5,
    8
  );

  const nlExpectedRuns = clamp(
    4.2 - alAdvantage * 1.5,
    1.5,
    8
  );

  function sampleRuns(expected: number): number {
    const threshold = Math.exp(-expected);

    let product = 1;
    let count = 0;

    do {
      count++;
      product *= random();
    } while (product > threshold);

    return count - 1;
  }

  let americanLeagueRuns =
    sampleRuns(alExpectedRuns);

  let nationalLeagueRuns =
    sampleRuns(nlExpectedRuns);

  let innings = 9;

  while (
    americanLeagueRuns === nationalLeagueRuns &&
    innings < 15
  ) {
    innings++;

    americanLeagueRuns += sampleRuns(
      alExpectedRuns / 9
    );

    nationalLeagueRuns += sampleRuns(
      nlExpectedRuns / 9
    );
  }

  // Safety fallback for exceptionally long ties.

  if (americanLeagueRuns === nationalLeagueRuns) {
    if (
      random() <
      alExpectedRuns /
        (alExpectedRuns + nlExpectedRuns)
    ) {
      americanLeagueRuns++;
    } else {
      nationalLeagueRuns++;
    }
  }

  const winningLeague: GMAwardLeague =
    americanLeagueRuns > nationalLeagueRuns
      ? "AL"
      : "NL";

  const winningRoster =
    winningLeague === "AL"
      ? al.roster
      : nl.roster;

  // Approximate game-specific MVP performances.
  // These are not regular-season statistics.

  const mvpCandidates = winningRoster
    .map(row => ({
      playerId: row.playerId,
      gameImpact:
        Math.log1p(
          Math.max(0, getPerformance(row))
        ) +
        random() * 5,
    }))
    .sort(
      (a, b) =>
        b.gameImpact - a.gameImpact ||
        a.playerId - b.playerId
    );

  const result: GMAllStarGameResult = {
    gameId: "all-star:" + state.season,
    season: state.season,
    date: state.gameDate,
    hostTeamId: state.hostTeamId,
    americanLeagueRuns,
    nationalLeagueRuns,
    winningLeague,
    innings,
    mvpPlayerId:
      mvpCandidates[0]?.playerId ?? null,
  };

  return {
    ...structuredClone(state),
    status: "completed",
    result,
  };
}
