import assert from "node:assert/strict";

import {
  simulateAllStarGame,
} from "../../src/lib/play-gm/simulateAllStarGame";

import type {
  GMAllStarCandidate,
} from "../../src/lib/play-gm/selectAllStarPlayers";

import type {
  GMAllStarState,
  GMAllStarSelection,
  GMAwardLeague,
  GMAwardPosition,
} from "../../src/lib/play-gm/awardsTypes";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const selections: GMAllStarSelection[] = [];
const candidates: GMAllStarCandidate[] = [];

const positions: GMAwardPosition[] = [
  "C", "1B", "2B", "3B", "SS",
  "OF", "OF", "OF", "DH",
];

const leagues: GMAwardLeague[] = ["AL", "NL"];

for (const league of leagues) {
  const base = league === "AL" ? 100 : 200;
  const teamId = league === "AL" ? 147 : 121;

  for (let i = 0; i < 32; i++) {
    const playerId = base + i;

    const role =
      i < 9
        ? "starter"
        : i < 20
          ? "reserve"
          : "pitcher";

    const position: GMAwardPosition =
      role === "pitcher"
        ? "P"
        : positions[i % positions.length];

    selections.push({
      playerId,
      playerName: "Player " + playerId,
      teamId,
      league,
      position,
      role,
      selectionMethod: "performance",
      selectionDate: "2027-07-05",
      status: "selected",
    });

    candidates.push({
      playerId,
      playerName: "Player " + playerId,
      teamId,
      league,
      position,
      role: role === "pitcher"
        ? "pitcher"
        : "hitter",
      score: 100 - i,
    });
  }
}

const state: GMAllStarState = {
  season: 2027,
  gameDate: "2027-07-13",
  hostTeamId: 121,
  status: "rosters-finalized",
  selections,
  result: null,
};

const input = {
  state,
  candidates,
  seed: "all-star-test",
  currentDate: "2027-07-13",
};

const snapshot = structuredClone(input);

const completed = simulateAllStarGame(input);
const result = completed.result!;

assert.equal(completed.status, "completed");
pass("All-Star Game completed");

assert.ok(result);
pass("Game result generated");

assert.equal(result.gameId, "all-star:2027");
pass("Stable All-Star Game identifier");

assert.equal(result.season, 2027);
pass("Season attribution preserved");

assert.equal(result.date, "2027-07-13");
pass("Scheduled game date preserved");

assert.equal(result.hostTeamId, 121);
pass("Host team preserved");

assert.ok(
  Number.isSafeInteger(result.americanLeagueRuns) &&
  result.americanLeagueRuns >= 0
);
pass("Valid American League score");

assert.ok(
  Number.isSafeInteger(result.nationalLeagueRuns) &&
  result.nationalLeagueRuns >= 0
);
pass("Valid National League score");

assert.notEqual(
  result.americanLeagueRuns,
  result.nationalLeagueRuns
);
pass("Game finishes with a winner");

assert.equal(
  result.winningLeague,
  result.americanLeagueRuns >
    result.nationalLeagueRuns
      ? "AL"
      : "NL"
);
pass("Winning league matches final score");

assert.ok(
  result.innings >= 9 &&
  result.innings <= 15
);
pass("Regulation and extra innings supported");

assert.ok(result.mvpPlayerId !== null);
pass("All-Star Game MVP selected");

assert.ok(
  selections.some(
    row =>
      row.playerId === result.mvpPlayerId &&
      row.league === result.winningLeague
  )
);
pass("MVP belongs to winning roster");

assert.deepEqual(
  completed.selections,
  selections
);
pass("All-Star selections preserved");

assert.deepEqual(
  simulateAllStarGame(input),
  completed
);
pass("Seeded game simulation deterministic");

assert.deepEqual(
  simulateAllStarGame({
    ...input,
    state: completed,
  }),
  completed
);
pass("Completed game cannot be simulated twice");

assert.throws(() =>
  simulateAllStarGame({
    ...input,
    currentDate: "2027-07-12",
  })
);
pass("Premature game simulation rejected");

assert.throws(() =>
  simulateAllStarGame({
    ...input,
    state: {
      ...state,
      status: "selection",
    },
  })
);
pass("Unfinalized rosters rejected");

assert.throws(() =>
  simulateAllStarGame({
    ...input,
    state: {
      ...state,
      selections: [
        ...selections,
        selections[0],
      ],
    },
  })
);
pass("Duplicate roster players rejected");

assert.throws(() =>
  simulateAllStarGame({
    ...input,
    candidates: candidates.slice(1),
  })
);
pass("Missing performance data rejected");

assert.throws(() =>
  simulateAllStarGame({
    ...input,
    state: {
      ...state,
      selections: selections.filter(
        row => row.playerId !== 100
      ),
    },
  })
);
pass("Incomplete starting lineup rejected");

assert.throws(() =>
  simulateAllStarGame({
    ...input,
    state: {
      ...state,
      selections: selections.filter(
        row =>
          row.league !== "AL" ||
          row.role !== "pitcher"
      ),
    },
  })
);
pass("Roster without pitchers rejected");

const withdrawn = simulateAllStarGame({
  ...input,
  state: {
    ...state,
    selections: selections.map(row =>
      row.playerId === 131
        ? {...row, status: "withdrawn" as const}
        : row
    ),
  },
});

assert.notEqual(
  withdrawn.result!.mvpPlayerId,
  131
);
pass("Withdrawn players excluded from game participation");

const outcomes = new Set<string>();
let extraInningGames = 0;

for (let i = 0; i < 200; i++) {
  const game = simulateAllStarGame({
    ...input,
    seed: "simulation-" + i,
  }).result!;

  assert.notEqual(
    game.americanLeagueRuns,
    game.nationalLeagueRuns
  );

  outcomes.add(
    game.americanLeagueRuns + ":" +
    game.nationalLeagueRuns
  );

  if (game.innings > 9) {
    extraInningGames++;
  }
}

assert.ok(outcomes.size > 1);
pass("Different seeds produce varied game results");

assert.ok(extraInningGames > 0);
pass("Extra innings exercised across simulated games");

assert.deepEqual(input, snapshot);
pass("Original state and performance inputs unchanged");

assert.equal(passed, 26);

console.log();
console.log("ALL-STAR GAME CHECKS: 26/26 PASS");
console.log("ALL-STAR GAME SIMULATION: PASS");
