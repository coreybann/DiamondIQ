import assert from "node:assert/strict";

import {
  constructAllStarRoster,
  GM_ALL_STAR_ROSTER_SIZE,
} from "../../src/lib/play-gm/constructAllStarRoster";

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

const teams = [
  108, 110, 111, 114, 116,
  117, 118, 133, 136, 139,
  140, 141, 142, 145, 147,
];

const positions: GMAwardPosition[] = [
  "C", "1B", "2B", "3B",
  "SS", "LF", "CF", "RF", "DH",
];

const players: GMMVPPlayerInput[] = [];

for (const teamId of teams) {
  for (let i = 0; i < positions.length; i++) {
    const playerId = teamId * 100 + i;

    players.push({
      playerId,
      playerName: "Player " + playerId,
      teamId,
      league: "AL",
      position: positions[i],
      teamGames: 85,
      batting: {
        playerId,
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
    });
  }

  for (let i = 0; i < 4; i++) {
    const playerId = teamId * 100 + 50 + i;

    players.push({
      playerId,
      playerName: "Pitcher " + playerId,
      teamId,
      league: "AL",
      position: "P",
      teamGames: 85,
      batting: null,
      pitching: {
        playerId,
        teamId,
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
    });
  }
}

const snapshot = structuredClone(players);
const date = "2027-07-05";

const roster = constructAllStarRoster(
  players,
  "AL",
  teams,
  date
);

assert.equal(GM_ALL_STAR_ROSTER_SIZE, 32);
pass("Thirty-two-player roster limit established");

assert.equal(roster.selections.length, 32);
pass("Complete All-Star roster constructed");

assert.equal(roster.hitterCount, 20);
pass("Twenty position players selected");

assert.equal(roster.pitcherCount, 12);
pass("Twelve pitchers selected");

assert.equal(
  roster.selections.filter(
    row => row.role === "starter"
  ).length,
  9
);
pass("Nine starting position players preserved");

assert.equal(
  roster.selections.filter(
    row => row.role === "reserve"
  ).length,
  11
);
pass("Eleven reserve hitters selected");

assert.equal(
  new Set(
    roster.selections.map(row => row.playerId)
  ).size,
  32
);
pass("All roster players unique");

assert.equal(roster.representedTeamIds.length, 15);
pass("Every league team represented");

assert.deepEqual(roster.unrepresentedTeamIds, []);
pass("No teams omitted");

assert.ok(
  roster.selections.some(
    row =>
      row.selectionMethod === "team-representation"
  )
);
pass("Team representation selections identified");

assert.ok(
  roster.selections.every(
    row => row.league === "AL"
  )
);
pass("League separation preserved");

assert.ok(
  roster.selections.every(
    row => row.selectionDate === date
  )
);
pass("Selection dates preserved");

assert.equal(roster.complete, true);
pass("Complete roster status assigned");

assert.deepEqual(roster.warnings, []);
pass("Complete roster produces no warnings");

const unavailableId =
  roster.selections[0].playerId;

const replacement = constructAllStarRoster(
  players,
  "AL",
  teams,
  date,
  new Set([unavailableId])
);

assert.ok(
  !replacement.selections.some(
    row => row.playerId === unavailableId
  )
);
pass("Unavailable players excluded");

assert.equal(replacement.complete, true);
pass("Roster reconstructed around unavailable player");

const missingTeam = constructAllStarRoster(
  players.filter(row => row.teamId !== 147),
  "AL",
  teams,
  date
);

assert.ok(
  missingTeam.unrepresentedTeamIds.includes(147)
);
pass("Unavailable team representation identified");

assert.equal(missingTeam.complete, false);
pass("Missing team representation prevents complete status");

const hittersOnly = constructAllStarRoster(
  players.filter(row => row.batting !== null),
  "AL",
  teams,
  date
);

assert.equal(hittersOnly.pitcherCount, 0);
pass("Missing pitching pool not fabricated");

assert.equal(hittersOnly.complete, false);
pass("Incomplete pitching roster flagged");

const twoWayPlayers = structuredClone(players);

const twoWay = twoWayPlayers.find(
  row => row.playerId === 10800
)!;

const pitchingSource = players.find(
  row => row.pitching !== null
)!;

twoWay.pitching = {
  ...pitchingSource.pitching!,
  playerId: twoWay.playerId,
  teamId: twoWay.teamId,
};

const twoWayRoster = constructAllStarRoster(
  twoWayPlayers,
  "AL",
  teams,
  date
);

assert.equal(
  new Set(
    twoWayRoster.selections.map(
      row => row.playerId
    )
  ).size,
  twoWayRoster.selections.length
);
pass("Two-way players do not occupy duplicate roster spots");

const empty = constructAllStarRoster(
  [],
  "AL",
  teams,
  date
);

assert.equal(empty.selections.length, 0);
assert.equal(empty.complete, false);
pass("Empty candidate pools handled safely");

assert.throws(() =>
  constructAllStarRoster(
    players,
    "AL",
    [147, 147],
    date
  )
);
pass("Invalid league team lists rejected");

assert.deepEqual(
  constructAllStarRoster(
    [...players].reverse(),
    "AL",
    [...teams].reverse(),
    date
  ),
  roster
);
pass("Roster construction independent of input order");

assert.deepEqual(
  constructAllStarRoster(
    players,
    "AL",
    teams,
    date
  ),
  roster
);
pass("Roster construction deterministic");

assert.deepEqual(players, snapshot);
pass("Original player inputs unchanged");

assert.equal(passed, 26);

console.log();
console.log("ALL-STAR ROSTER CHECKS: 26/26 PASS");
console.log("ALL-STAR ROSTER CONSTRUCTION: PASS");
