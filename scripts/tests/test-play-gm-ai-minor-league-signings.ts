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
  runAIMinorLeagueSignings,
} from "../../src/lib/play-gm/runAIMinorLeagueSignings";

const aiMinorWorld = structuredClone(decisionWorld);
const aiMinorHumanId = aiMinorWorld.teams[0].id;

aiMinorWorld.players[0].salaryMillions = 0.8;
aiMinorWorld.players[0].age = 33;

const aiMinorSnapshot = structuredClone(aiMinorWorld);

const aiMinorResult = runAIMinorLeagueSignings(
  aiMinorWorld,
  aiMinorHumanId,
  0.8
);

assert.equal(aiMinorResult.signings, 1);
pass("AI completes eligible minor league signing");

const aiMinorSignedPlayer =
  aiMinorResult.universe.players[0];

assert.notEqual(
  aiMinorSignedPlayer.organizationId,
  null
);
pass("Free agent joins an organization");

assert.notEqual(
  aiMinorSignedPlayer.organizationId,
  aiMinorHumanId
);
pass("AI cannot sign for human-controlled organization");

assert.equal(
  aiMinorSignedPlayer.rosterStatus,
  "minor-league"
);
pass("AI signing assigned to minor league roster");

assert.equal(
  aiMinorSignedPlayer.minorLeagueContract?.status,
  "active"
);
pass("AI contract terms recorded");

assert.equal(aiMinorSignedPlayer.onFortyMan, false);
assert.equal(aiMinorSignedPlayer.onActiveRoster, false);
pass("AI signing preserves MLB roster capacity");

assert.deepEqual(
  aiMinorResult.universe.teams.find(
    team => team.id === aiMinorHumanId
  ),
  aiMinorWorld.teams.find(
    team => team.id === aiMinorHumanId
  )
);
pass("Human organization remains unchanged");

for (const team of aiMinorWorld.teams) {
  const updatedTeam =
    aiMinorResult.universe.teams.find(
      entry => entry.id === team.id
    )!;

  assert.equal(
    updatedTeam.payrollMillions,
    team.payrollMillions
  );
}
pass("All 30 MLB payrolls preserved");

assert.equal(
  aiMinorResult.universe.transactions.length,
  aiMinorWorld.transactions.length + 1
);
pass("AI signing transaction recorded");

const aiMinorRepeated = runAIMinorLeagueSignings(
  aiMinorResult.universe,
  aiMinorHumanId,
  0.8
);

assert.equal(aiMinorRepeated.signings, 0);
pass("Already signed player cannot sign again");

const aiMinorExpensive = structuredClone(aiMinorWorld);
aiMinorExpensive.players[0].salaryMillions = 10;

assert.equal(
  runAIMinorLeagueSignings(
    aiMinorExpensive,
    aiMinorHumanId,
    0.8
  ).signings,
  0
);
pass("High-value free agent excluded");

const aiMinorMultiple = structuredClone(aiMinorWorld);

for (let i = 0; i < 5; i++) {
  aiMinorMultiple.players.push({
    ...structuredClone(aiMinorMultiple.players[0]),
    id: 990000 + i,
    name: "Synthetic Free Agent " + i,
  });
}

const aiMinorLimited = runAIMinorLeagueSignings(
  aiMinorMultiple,
  aiMinorHumanId,
  0.8,
  2
);

assert.equal(aiMinorLimited.signings, 2);
pass("Signing limit enforced");

const aiMinorNewContracts =
  aiMinorLimited.universe.players.filter(
    player => player.minorLeagueContract?.status === "active"
  );

assert.equal(
  new Set(
    aiMinorNewContracts.map(
      player => player.organizationId
    )
  ).size,
  2
);
pass("Signings distributed across AI organizations");

assert.equal(
  runAIMinorLeagueSignings(
    aiMinorWorld,
    aiMinorHumanId,
    0.8,
    0
  ).signings,
  0
);
pass("Zero signing limit respected");

assert.throws(() =>
  runAIMinorLeagueSignings(
    aiMinorWorld,
    -1,
    0.8
  )
);
pass("Unknown human organization rejected");

assert.throws(() =>
  runAIMinorLeagueSignings(
    aiMinorWorld,
    aiMinorHumanId,
    -1
  )
);
pass("Invalid minimum salary rejected");

assert.throws(() =>
  runAIMinorLeagueSignings(
    aiMinorWorld,
    aiMinorHumanId,
    0.8,
    -1
  )
);
pass("Invalid signing limit rejected");

assert.deepEqual(
  runAIMinorLeagueSignings(
    aiMinorWorld,
    aiMinorHumanId,
    0.8
  ),
  aiMinorResult
);
pass("AI signing decisions are deterministic");

assert.deepEqual(aiMinorWorld, aiMinorSnapshot);
pass("Original universe remains unchanged");

console.log();
console.log("AI MINOR LEAGUE SIGNINGS: PASS");
