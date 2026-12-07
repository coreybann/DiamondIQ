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


import {
  evaluateMinorLeagueContractDecision,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractDecision";

import type {
  GMMinorLeagueDecisionContext,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractDecision";

const decisionWorld = structuredClone(minorContractUniverse);
decisionWorld.players[0].age = 27;

const decisionContext: GMMinorLeagueDecisionContext = {
  minimumMajorLeagueSalaryMillions: offerMinimum,
  expectedMajorLeagueSalaryMillions: offerMinimum,
  competingMajorLeagueOffer: false,
};


import {
  executeMinorLeagueSigning,
} from "../../src/lib/play-gm/executeMinorLeagueSigning";

const signingSnapshot = structuredClone(decisionWorld);

const signingTeamBefore = decisionWorld.teams.find(
  team => team.id === validMinorOffer.teamId
)!;

const signingFortyManBefore =
  decisionWorld.players.filter(
    player =>
      player.organizationId === signingTeamBefore.id &&
      player.onFortyMan
  ).length;

const signingResult = executeMinorLeagueSigning(
  decisionWorld,
  validMinorOffer,
  decisionContext
);

const signedMinorPlayer = signingResult.players.find(
  player => player.id === validMinorOffer.playerId
)!;

const signedMinorTeam = signingResult.teams.find(
  team => team.id === validMinorOffer.teamId
)!;

assert.equal(
  signedMinorPlayer.organizationId,
  signedMinorTeam.id
);
pass("Player transferred to signing organization");

assert.equal(
  signedMinorPlayer.rosterStatus,
  "minor-league"
);
pass("Player assigned to minor league roster");

assert.equal(signedMinorPlayer.onFortyMan, false);
pass("Signing does not occupy 40-man roster spot");

assert.equal(signedMinorPlayer.onActiveRoster, false);
pass("Signing does not occupy active roster spot");

assert.equal(
  signingResult.players.filter(
    player =>
      player.organizationId === signedMinorTeam.id &&
      player.onFortyMan
  ).length,
  signingFortyManBefore
);
pass("Existing 40-man roster count preserved");

assert.equal(
  signedMinorTeam.playerIds.filter(
    id => id === signedMinorPlayer.id
  ).length,
  1
);
pass("Organizational membership recorded exactly once");

assert.equal(
  signedMinorPlayer.minorLeagueContract?.status,
  "active"
);
pass("Active minor league contract recorded");

assert.equal(
  signedMinorPlayer.minorLeagueContract?.minorLeagueSalaryMillions,
  validMinorOffer.minorLeagueSalaryMillions
);
pass("Minor league salary preserved");

assert.equal(
  signedMinorPlayer.minorLeagueContract?.majorLeagueSalaryMillions,
  validMinorOffer.majorLeagueSalaryMillions
);
pass("Potential MLB salary preserved");

assert.equal(
  signedMinorPlayer.minorLeagueContract?.nonRosterInvitation,
  true
);
pass("Non-roster invitation recorded");

assert.equal(
  signedMinorPlayer.minorLeagueContract?.endSeason,
  decisionWorld.season
);
pass("Contract covers current franchise season");

assert.equal(
  signedMinorPlayer.contractTerms,
  undefined
);
pass("No guaranteed major league contract created");

assert.equal(signedMinorPlayer.salaryMillions, null);
pass("Minor league salary excluded from MLB salary field");

assert.equal(
  signedMinorTeam.payrollMillions,
  signingTeamBefore.payrollMillions
);
pass("MLB payroll unchanged");

assert.equal(
  signedMinorTeam.payrollKnown,
  signingTeamBefore.payrollKnown
);
pass("Payroll completeness preserved");

assert.equal(
  signingResult.transactions.length,
  decisionWorld.transactions.length + 1
);
pass("Signing transaction created");

const minorSigningTransaction =
  signingResult.transactions[
    signingResult.transactions.length - 1
  ];

assert.equal(minorSigningTransaction.type, "signing");

assert.ok(
  minorSigningTransaction.description.includes(
    "minor league contract"
  )
);
pass("Transaction identifies minor league signing");

assert.throws(() =>
  executeMinorLeagueSigning(
    signingResult,
    validMinorOffer,
    decisionContext
  )
);
pass("Duplicate signing rejected");

assert.throws(() =>
  executeMinorLeagueSigning(
    decisionWorld,
    validMinorOffer,
    {
      ...decisionContext,
      competingMajorLeagueOffer: true,
    }
  )
);
pass("Rejected contract cannot be executed");

assert.throws(() =>
  executeMinorLeagueSigning(
    decisionWorld,
    {
      ...validMinorOffer,
      nonRosterInvitation: false,
    },
    decisionContext
  )
);
pass("Unaccepted negotiation cannot be executed");

assert.deepEqual(
  signingResult.teams.filter(
    team => team.id !== signedMinorTeam.id
  ),
  decisionWorld.teams.filter(
    team => team.id !== signedMinorTeam.id
  )
);
pass("Other organizations unchanged");

assert.deepEqual(decisionWorld, signingSnapshot);
pass("Original universe remains unchanged");

console.log();
console.log("MINOR LEAGUE SIGNING EXECUTION: PASS");
