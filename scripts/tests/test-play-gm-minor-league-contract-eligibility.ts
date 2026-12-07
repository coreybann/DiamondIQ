import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  runDailyGameSimulation,
} from "../../src/lib/play-gm/runDailyGameSimulation";

function pass(label: string) {
  console.log(label + ": PASS");
}

const positions = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
  "C", "OF", "SS", "1B",
  "SP", "SP", "SP", "SP", "SP",
  "RP", "RP", "RP", "RP",
  "RP", "RP", "RP", "CP",
];

const players: GMPlayer[] = [];
const teams: GMTeam[] = [];

for (let teamId = 1; teamId <= 30; teamId++) {
  const roster = positions.map(
    (position, i): GMPlayer => ({
      id: teamId * 100 + i + 1,
      name: "Player " + teamId + "-" + i,
      age: 27,
      position,
      bats: "R",
      throws: "R",
      organizationId: teamId,
      rosterStatus: "active",
      onFortyMan: true,
      onActiveRoster: true,
      salaryMillions: 1,
      salaryType: "simulated",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
    })
  );

  players.push(...roster);

  teams.push({
    id: teamId,
    name: "Team " + teamId,
    abbreviation: "T" + teamId,
    playerIds: roster.map(player => player.id),
    payrollMillions: 100,
    payrollKnown: true,
  });
}

function makeGame(
  id: string,
  homeTeamId: number,
  awayTeamId: number,
  date = "2027-03-25",
  gameNumber = 1
): GMScheduledGame {
  return {
    id,
    season: 2027,
    date,
    gameType: "regular-season",
    homeTeamId,
    awayTeamId,
    status: "scheduled",
    gameNumber,
    scheduledInnings: 9,
    source: "simulated",
    result: null,
  };
}

const games = Array.from(
  { length: 15 },
  (_, i) => makeGame(
    "opening-day-" + i,
    i * 2 + 1,
    i * 2 + 2
  )
);

games.push(
  makeGame("next-day", 1, 2, "2027-03-26")
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-03-25",
  season: 2027,
  teams,
  players,
  transactions: [],
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games,
    lastSimulatedDate: null,
  },
};

const profiles: GMLeaguePerformanceProfiles = {
  sourceSeason: 2026,
  hitting: new Map(),
  pitching: new Map(),
};


import {
  evaluateMinorLeagueContractEligibility,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractEligibility";

const minorContractUniverse = structuredClone(universe);

const minorContractPlayer =
  minorContractUniverse.players[0];

const minorContractPlayerId = minorContractPlayer.id;
const minorContractTeamId =
  minorContractUniverse.teams[0].id;

for (const team of minorContractUniverse.teams) {
  team.playerIds = team.playerIds.filter(
    id => id !== minorContractPlayerId
  );
}

minorContractPlayer.organizationId = null;
minorContractPlayer.rosterStatus = "free-agent";
minorContractPlayer.onFortyMan = false;
minorContractPlayer.onActiveRoster = false;

delete minorContractPlayer.contractTerms;
delete minorContractPlayer.minorLeagueContract;

function checkMinorContractEligibility(
  world: GMUniverse,
  expected: boolean,
  label: string,
  playerId = minorContractPlayerId,
  teamId = minorContractTeamId
) {
  const result = evaluateMinorLeagueContractEligibility(
    world,
    playerId,
    teamId
  );

  assert.equal(result.eligible, expected);

  if (!expected) {
    assert.ok(result.reason);
  }

  pass(label);
}

const minorContractSnapshot =
  structuredClone(minorContractUniverse);

checkMinorContractEligibility(
  minorContractUniverse,
  true,
  "Available free agent eligible"
);

checkMinorContractEligibility(
  minorContractUniverse,
  false,
  "Unknown player rejected",
  -1
);

checkMinorContractEligibility(
  minorContractUniverse,
  false,
  "Unknown organization rejected",
  minorContractPlayerId,
  -1
);

checkMinorContractEligibility(
  universe,
  false,
  "Existing organizational player rejected"
);

const minorContractFortyMan =
  structuredClone(minorContractUniverse);

minorContractFortyMan.players[0].onFortyMan = true;

checkMinorContractEligibility(
  minorContractFortyMan,
  false,
  "Inconsistent 40-man assignment rejected"
);

const minorContractActive =
  structuredClone(minorContractUniverse);

minorContractActive.players[0].onActiveRoster = true;

checkMinorContractEligibility(
  minorContractActive,
  false,
  "Inconsistent active roster assignment rejected"
);

const minorContractAssigned =
  structuredClone(minorContractUniverse);

minorContractAssigned.teams[0].playerIds.push(
  minorContractPlayerId
);

checkMinorContractEligibility(
  minorContractAssigned,
  false,
  "Inconsistent organizational membership rejected"
);

const minorContractFullRoster =
  structuredClone(minorContractUniverse);

const minorContractRosterTeam =
  minorContractFullRoster.teams[0];

for (let i = 0; i < 40; i++) {
  const additionalPlayer = {
    ...structuredClone(minorContractPlayer),
    id: 900000 + i,
    organizationId: minorContractTeamId,
    rosterStatus: "40-man" as const,
    onFortyMan: true,
    onActiveRoster: false,
  };

  minorContractFullRoster.players.push(additionalPlayer);
  minorContractRosterTeam.playerIds.push(additionalPlayer.id);
}

checkMinorContractEligibility(
  minorContractFullRoster,
  true,
  "Full 40-man roster does not prevent minor league signing"
);

const minorContractExisting =
  structuredClone(minorContractUniverse);

minorContractExisting.players[0].minorLeagueContract = {
  modelVersion: 1,
  teamId: minorContractTeamId,
  signedDate: minorContractUniverse.currentDate,
  startSeason: minorContractUniverse.season,
  endSeason: minorContractUniverse.season,
  minorLeagueSalaryMillions: 0.04,
  majorLeagueSalaryMillions: 0.8,
  nonRosterInvitation: true,
  status: "active",
};

checkMinorContractEligibility(
  minorContractExisting,
  false,
  "Duplicate active minor league contract rejected"
);

minorContractExisting.players[0].minorLeagueContract.status =
  "expired";

checkMinorContractEligibility(
  minorContractExisting,
  true,
  "Expired minor league contract permits new signing"
);

assert.deepEqual(
  minorContractUniverse,
  minorContractSnapshot
);

pass("Eligibility evaluation does not mutate universe");

console.log();
console.log("MINOR LEAGUE CONTRACT ELIGIBILITY: PASS");
