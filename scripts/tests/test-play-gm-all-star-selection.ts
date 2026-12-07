import assert from "node:assert/strict";

import {
  evaluateAllStarCandidates,
  selectAllStarPlayers,
} from "../../src/lib/play-gm/selectAllStarPlayers";

import type {
  GMMVPPlayerInput,
} from "../../src/lib/play-gm/evaluateMVPCandidates";

import type {
  GMAwardPosition,
} from "../../src/lib/play-gm/awardsTypes";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

function hitter(
  id: number,
  position: GMAwardPosition,
  teamId = 147
): GMMVPPlayerInput {
  return {
    playerId: id,
    playerName: "Player " + id,
    teamId,
    league: "AL",
    position,
    teamGames: 85,
    batting: {
      playerId: id,
      teamId,
      games: 80,
      plateAppearances: 350,
      atBats: 300,
      runs: 55,
      hits: 100,
      singles: 55,
      doubles: 20,
      triples: 5,
      homeRuns: 20,
      runsBattedIn: 60,
      walks: 45,
      strikeouts: 60,
      hitByPitch: 5,
      totalBases: 190,
    },
    pitching: null,
  };
}

const positions: GMAwardPosition[] = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
];

const startingPlayers = positions.map(
  (position, i) => hitter(i + 1, position)
);

const reserve = hitter(20, "SS");
const fourthOutfielder = hitter(21, "CF");
const utility = hitter(22, "UTIL");

const pitcher: GMMVPPlayerInput = {
  ...hitter(30, "P"),
  batting: null,
  pitching: {
    playerId: 30,
    teamId: 147,
    games: 18,
    battersFaced: 420,
    outsRecorded: 315,
    hitsAllowed: 75,
    runsAllowed: 25,
    walksAllowed: 25,
    strikeouts: 130,
    homeRunsAllowed: 10,
    hitBatters: 3,
  },
};

const reliever: GMMVPPlayerInput = {
  ...pitcher,
  playerId: 31,
  pitching: {
    ...pitcher.pitching!,
    playerId: 31,
    games: 40,
    battersFaced: 160,
    outsRecorded: 120,
    hitsAllowed: 25,
    runsAllowed: 8,
    walksAllowed: 10,
    strikeouts: 55,
    homeRunsAllowed: 3,
    hitBatters: 2,
  },
};

const nationalLeague = {
  ...hitter(40, "SS", 121),
  league: "NL" as const,
};

const players = [
  ...startingPlayers,
  reserve,
  fourthOutfielder,
  utility,
  pitcher,
  reliever,
  nationalLeague,
];

const snapshot = structuredClone(players);

const selectionDate = "2027-07-05";

const selected = selectAllStarPlayers(
  players,
  "AL",
  selectionDate
);

assert.equal(selected.starters.length, 9);
pass("Nine positional starters selected");

assert.equal(
  selected.starters.filter(
    row => row.position === "OF"
  ).length,
  3
);
pass("Three outfield starters selected");

assert.equal(
  selected.starters.filter(
    row => row.position === "DH"
  ).length,
  1
);
pass("Designated hitter starter selected");

assert.equal(
  new Set(
    selected.starters.map(row => row.playerId)
  ).size,
  9
);
pass("Starting players are unique");

assert.ok(
  selected.starters.every(
    row => row.league === "AL"
  )
);
pass("League separation enforced");

assert.ok(
  selected.starters.every(
    row => row.role === "starter"
  )
);
pass("Starter roles assigned");

assert.ok(
  selected.starters.every(
    row => row.selectionDate === selectionDate
  )
);
pass("Selection date preserved");

assert.ok(
  selected.starters.every(
    row => row.status === "selected"
  )
);
pass("Selection status initialized");

assert.ok(
  selected.reserveCandidates.some(
    row => row.playerId === 20
  )
);
pass("Additional positional players available as reserves");

assert.ok(
  selected.reserveCandidates.some(
    row => row.playerId === 21
  )
);
pass("Additional outfielders available as reserves");

assert.ok(
  selected.reserveCandidates.some(
    row => row.playerId === 22
  )
);
pass("Utility players available as reserves");

assert.ok(
  selected.reserveCandidates.every(
    row => !selected.starters.some(
      starter => starter.playerId === row.playerId
    )
  )
);
pass("Starters excluded from hitter reserve pool");

assert.equal(
  selected.pitchingCandidates.length,
  2
);
pass("Separate pitching candidate pool generated");

assert.ok(
  selected.pitchingCandidates.some(
    row => row.playerId === 30
  )
);
pass("Starting pitchers eligible");

assert.ok(
  selected.pitchingCandidates.some(
    row => row.playerId === 31
  )
);
pass("Relief pitchers eligible");

assert.equal(
  selectAllStarPlayers(
    players,
    "NL",
    selectionDate
  ).starters[0].playerId,
  40
);
pass("National League selections independent");

const limited = hitter(50, "SS");

limited.batting = {
  ...limited.batting!,
  games: 1,
  plateAppearances: 4,
  atBats: 4,
  hits: 1,
  singles: 1,
  doubles: 0,
  triples: 0,
  homeRuns: 0,
  totalBases: 1,
  walks: 0,
  hitByPitch: 0,
  runs: 0,
  runsBattedIn: 0,
  strikeouts: 1,
};

assert.equal(
  evaluateAllStarCandidates(
    [limited],
    "AL"
  ).length,
  0
);
pass("Insufficient participation excluded");

const twoWay = {
  ...hitter(60, "DH"),
  pitching: {
    ...pitcher.pitching!,
    playerId: 60,
  },
};

assert.equal(
  evaluateAllStarCandidates(
    [twoWay],
    "AL"
  ).length,
  2
);
pass("Two-way players evaluated in both roles");

assert.deepEqual(
  selectAllStarPlayers(
    [],
    "AL",
    selectionDate
  ),
  {
    starters: [],
    reserveCandidates: [],
    pitchingCandidates: [],
  }
);
pass("Empty candidate pools handled");

assert.throws(() =>
  selectAllStarPlayers(
    [reserve, reserve],
    "AL",
    selectionDate
  )
);
pass("Duplicate candidates rejected");

assert.throws(() =>
  selectAllStarPlayers(
    players,
    "AL",
    "2027-02-30"
  )
);
pass("Invalid selection dates rejected");

assert.deepEqual(
  selectAllStarPlayers(
    [...players].reverse(),
    "AL",
    selectionDate
  ),
  selected
);
pass("Selection independent of input order");

assert.deepEqual(
  selectAllStarPlayers(
    players,
    "AL",
    selectionDate
  ),
  selected
);
pass("All-Star selection deterministic");

assert.deepEqual(players, snapshot);
pass("Original player inputs unchanged");

assert.equal(passed, 24);

console.log();
console.log("ALL-STAR SELECTION CHECKS: 24/24 PASS");
console.log("ALL-STAR PLAYER SELECTION: PASS");
