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


import type {
  GMMinorLeagueContractOffer,
} from "../../src/lib/play-gm/minorLeagueContractTypes";

import {
  validateMinorLeagueContractOffer,
} from "../../src/lib/play-gm/validateMinorLeagueContractOffer";

const offerMinimum = 0.8;

const validMinorOffer: GMMinorLeagueContractOffer = {
  playerId: minorContractPlayerId,
  teamId: minorContractTeamId,
  minorLeagueSalaryMillions: 0.04,
  majorLeagueSalaryMillions: offerMinimum,
  nonRosterInvitation: true,
};

const offerValidationSnapshot =
  structuredClone(minorContractUniverse);

function acceptMinorOffer(
  label: string,
  changes: Partial<GMMinorLeagueContractOffer> = {}
) {
  assert.doesNotThrow(() =>
    validateMinorLeagueContractOffer(
      minorContractUniverse,
      { ...validMinorOffer, ...changes },
      offerMinimum
    )
  );

  pass(label);
}

function rejectMinorOffer(
  label: string,
  changes: Partial<GMMinorLeagueContractOffer>,
  minimum = offerMinimum
) {
  assert.throws(() =>
    validateMinorLeagueContractOffer(
      minorContractUniverse,
      { ...validMinorOffer, ...changes },
      minimum
    )
  );

  pass(label);
}

acceptMinorOffer("Valid minor league offer accepted");

acceptMinorOffer(
  "Offer without spring invitation accepted",
  { nonRosterInvitation: false }
);

acceptMinorOffer(
  "Above-minimum major league salary accepted",
  { majorLeagueSalaryMillions: 1.2 }
);

acceptMinorOffer(
  "Higher minor league salary accepted",
  { minorLeagueSalaryMillions: 0.15 }
);

rejectMinorOffer(
  "Zero minor league salary rejected",
  { minorLeagueSalaryMillions: 0 }
);

rejectMinorOffer(
  "Negative minor league salary rejected",
  { minorLeagueSalaryMillions: -0.04 }
);

rejectMinorOffer(
  "Nonfinite minor league salary rejected",
  { minorLeagueSalaryMillions: Infinity }
);

rejectMinorOffer(
  "NaN minor league salary rejected",
  { minorLeagueSalaryMillions: NaN }
);

rejectMinorOffer(
  "Below-minimum major league salary rejected",
  { majorLeagueSalaryMillions: 0.7 }
);

rejectMinorOffer(
  "Nonfinite major league salary rejected",
  { majorLeagueSalaryMillions: Infinity }
);

rejectMinorOffer(
  "NaN major league salary rejected",
  { majorLeagueSalaryMillions: NaN }
);

rejectMinorOffer(
  "Minor salary above major salary rejected",
  { minorLeagueSalaryMillions: 0.9 }
);

rejectMinorOffer(
  "Unknown player rejected",
  { playerId: 99999999 }
);

rejectMinorOffer(
  "Unknown organization rejected",
  { teamId: 99999999 }
);

rejectMinorOffer(
  "Fractional player identifier rejected",
  { playerId: 1.5 }
);

rejectMinorOffer(
  "Invalid invitation setting rejected",
  { nonRosterInvitation: "yes" as unknown as boolean }
);

rejectMinorOffer(
  "Invalid minimum salary rejected",
  {},
  0
);

rejectMinorOffer(
  "Nonfinite minimum salary rejected",
  {},
  Infinity
);

assert.throws(() =>
  validateMinorLeagueContractOffer(
    universe,
    validMinorOffer,
    offerMinimum
  )
);

pass("Offer to organizational player rejected");

assert.deepEqual(
  minorContractUniverse,
  offerValidationSnapshot
);

pass("Offer validation does not mutate universe");

console.log();
console.log("MINOR LEAGUE CONTRACT OFFER VALIDATION: PASS");
