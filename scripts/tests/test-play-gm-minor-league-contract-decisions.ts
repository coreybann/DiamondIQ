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

const decisionSnapshot = structuredClone(decisionWorld);

function evaluateDecision(
  offerChanges: Partial<GMMinorLeagueContractOffer> = {},
  contextChanges: Partial<GMMinorLeagueDecisionContext> = {},
  age: number | null = 27
) {
  const world = structuredClone(decisionWorld);
  world.players[0].age = age;

  return evaluateMinorLeagueContractDecision(
    world,
    { ...validMinorOffer, ...offerChanges },
    { ...decisionContext, ...contextChanges }
  );
}

const baselineDecision = evaluateDecision();

assert.equal(baselineDecision.decision, "accept");
pass("Reasonable minor league offer accepted");

assert.equal(
  evaluateDecision({}, {
    competingMajorLeagueOffer: true,
  }).decision,
  "reject"
);
pass("Competing major league offer preferred");

assert.equal(
  evaluateDecision({}, {
    expectedMajorLeagueSalaryMillions: 8,
  }).decision,
  "reject"
);
pass("High-value free agent rejects minor league offer");

assert.equal(
  evaluateDecision({
    nonRosterInvitation: false,
  }).decision,
  "negotiate"
);
pass("Marginal offer triggers negotiation");

assert.ok(
  evaluateDecision({
    minorLeagueSalaryMillions: 0.1,
  }).score > baselineDecision.score
);
pass("Higher minor league salary improves offer");

assert.ok(
  evaluateDecision({
    majorLeagueSalaryMillions: 1.2,
  }).score > baselineDecision.score
);
pass("Higher potential MLB salary improves offer");

assert.ok(
  baselineDecision.score >
  evaluateDecision({
    nonRosterInvitation: false,
  }).score
);
pass("Spring invitation improves offer");

assert.ok(
  evaluateDecision({}, {}, 35).score >
  baselineDecision.score
);
pass("Older veteran more receptive to minor league offer");

assert.ok(
  evaluateDecision({}, {}, 31).score >
  baselineDecision.score
);
pass("Veteran age adjustment applied");

assert.ok(
  Number.isFinite(
    evaluateDecision({}, {}, null).score
  )
);
pass("Unknown player age handled");

assert.ok(
  Number.isFinite(
    evaluateDecision({}, {
      expectedMajorLeagueSalaryMillions: null,
    }).score
  )
);
pass("Unknown market valuation handled");

assert.throws(() =>
  evaluateDecision({}, {
    expectedMajorLeagueSalaryMillions: -1,
  })
);
pass("Negative market valuation rejected");

assert.throws(() =>
  evaluateDecision({}, {
    expectedMajorLeagueSalaryMillions: Infinity,
  })
);
pass("Nonfinite market valuation rejected");

assert.throws(() =>
  evaluateDecision({
    minorLeagueSalaryMillions: -1,
  })
);
pass("Invalid contract offer rejected");

assert.throws(() =>
  evaluateDecision({}, {
    competingMajorLeagueOffer:
      "yes" as unknown as boolean,
  })
);
pass("Invalid competing offer setting rejected");

assert.deepEqual(
  evaluateDecision(),
  evaluateDecision()
);
pass("Identical inputs produce consistent decisions");

const maximumDecision = evaluateDecision({
  minorLeagueSalaryMillions: 1,
  majorLeagueSalaryMillions: 10,
}, {}, 40);

assert.ok(
  maximumDecision.score >= 0 &&
  maximumDecision.score <= 100
);
pass("Decision score remains within bounds");

evaluateMinorLeagueContractDecision(
  decisionWorld,
  validMinorOffer,
  decisionContext
);

assert.deepEqual(decisionWorld, decisionSnapshot);
pass("Player decision does not mutate universe");

console.log();
console.log("MINOR LEAGUE CONTRACT DECISIONS: PASS");
