import "fake-indexeddb/auto";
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
  getFranchise,
  saveFranchise,
} from "../../src/lib/play-gm/franchiseStorage";

import {
  saveFranchiseMinorLeagueSigning,
} from "../../src/lib/play-gm/saveFranchiseMinorLeagueSigning";

async function testMinorSigningPersistence() {
  const persistenceId = "minor-signing-persistence-test";

  const persistenceTeam = decisionWorld.teams.find(
    team => team.id === validMinorOffer.teamId
  )!;

  const timestamp = new Date().toISOString();

  await saveFranchise({
    id: persistenceId,
    name: "Minor League Signing Test",
    teamId: persistenceTeam.id,
    teamName: persistenceTeam.name,
    teamAbbreviation: persistenceTeam.abbreviation,
    currentDate: decisionWorld.currentDate,
    currentSeason: decisionWorld.season,
    phase: "spring-training",
    createdAt: timestamp,
    updatedAt: timestamp,
    revision: 0,
    universe: structuredClone(decisionWorld),
  });

  const initialSave = await getFranchise(persistenceId);

  assert.ok(initialSave?.universe);
  pass("Test franchise persisted");

  const initialRevision = initialSave.revision ?? 0;

  await assert.rejects(() =>
    saveFranchiseMinorLeagueSigning(
      persistenceId,
      {
        ...validMinorOffer,
        teamId: decisionWorld.teams[1].id,
      },
      decisionContext,
      initialRevision
    )
  );
  pass("Signing for another organization rejected");

  await assert.rejects(() =>
    saveFranchiseMinorLeagueSigning(
      persistenceId,
      validMinorOffer,
      decisionContext,
      initialRevision + 1
    )
  );
  pass("Incorrect franchise revision rejected");

  await assert.rejects(() =>
    saveFranchiseMinorLeagueSigning(
      persistenceId,
      validMinorOffer,
      decisionContext,
      -1
    )
  );
  pass("Invalid revision rejected");

  await assert.rejects(() =>
    saveFranchiseMinorLeagueSigning(
      persistenceId,
      validMinorOffer,
      {
        ...decisionContext,
        competingMajorLeagueOffer: true,
      },
      initialRevision
    )
  );
  pass("Rejected contract cannot be persisted");

  const unchangedSave = await getFranchise(persistenceId);

  assert.deepEqual(unchangedSave, initialSave);
  pass("Rejected operations leave save unchanged");

  await saveFranchiseMinorLeagueSigning(
    persistenceId,
    validMinorOffer,
    decisionContext,
    initialRevision
  );

  const saved = await getFranchise(persistenceId);

  assert.ok(saved?.universe);
  pass("Successful signing persisted");

  const persistedPlayer = saved.universe.players.find(
    player => player.id === validMinorOffer.playerId
  )!;

  assert.equal(
    persistedPlayer.organizationId,
    persistenceTeam.id
  );
  pass("Player ownership survives save reload");

  assert.equal(
    persistedPlayer.rosterStatus,
    "minor-league"
  );
  pass("Minor league roster assignment survives reload");

  assert.equal(
    persistedPlayer.minorLeagueContract?.status,
    "active"
  );
  pass("Minor league contract survives reload");

  assert.equal(
    persistedPlayer.minorLeagueContract?.nonRosterInvitation,
    true
  );
  pass("Spring invitation survives reload");

  assert.equal(persistedPlayer.onFortyMan, false);
  assert.equal(persistedPlayer.onActiveRoster, false);
  pass("MLB roster protections preserved");

  const persistedTeam = saved.universe.teams.find(
    team => team.id === persistenceTeam.id
  )!;

  assert.equal(
    persistedTeam.payrollMillions,
    persistenceTeam.payrollMillions
  );
  pass("MLB payroll remains unchanged after persistence");

  assert.equal(
    saved.universe.transactions.length,
    decisionWorld.transactions.length + 1
  );
  pass("Signing transaction survives reload");

  assert.equal(
    saved.revision,
    initialRevision + 1
  );
  pass("Franchise revision incremented");

  await assert.rejects(() =>
    saveFranchiseMinorLeagueSigning(
      persistenceId,
      validMinorOffer,
      decisionContext,
      initialRevision
    )
  );
  pass("Stale revision cannot overwrite completed signing");

  await assert.rejects(() =>
    saveFranchiseMinorLeagueSigning(
      persistenceId,
      validMinorOffer,
      decisionContext,
      saved.revision!
    )
  );
  pass("Duplicate signing rejected after reload");

  assert.deepEqual(
    await getFranchise(persistenceId),
    saved
  );
  pass("Failed repeat signings preserve completed save");

  console.log();
  console.log("MINOR LEAGUE SIGNING PERSISTENCE: PASS");
}

testMinorSigningPersistence().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
