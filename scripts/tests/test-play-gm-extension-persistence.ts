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
  evaluateContractExtensionEligibility,
} from "../../src/lib/play-gm/evaluateContractExtensionEligibility";

const extensionWorld = structuredClone(universe);
const extensionPlayer = extensionWorld.players[0];
const extensionPlayerId = extensionPlayer.id;
const extensionTeamId = extensionPlayer.organizationId!;

extensionPlayer.onFortyMan = true;
extensionPlayer.onActiveRoster = true;
extensionPlayer.rosterStatus = "active";


import {
  getEarliestExtensionStartSeason,
  validateContractExtensionOffer,
  type GMContractExtensionProposal,
} from "../../src/lib/play-gm/validateContractExtensionOffer";

const offerWorld = structuredClone(extensionWorld);

delete offerWorld.players[0].contractTerms;
delete offerWorld.players[0].contractOption;
offerWorld.contractExtensionOffers = [];

const validExtensionOffer: GMContractExtensionProposal = {
  playerId: extensionPlayerId,
  teamId: extensionTeamId,
  startSeason: offerWorld.season + 1,
  years: 5,
  annualSalaryMillions: 15,
};


import {
  evaluateContractExtensionDecision,
} from "../../src/lib/play-gm/evaluateContractExtensionDecision";

import {
  evaluateContractExtensionValue,
} from "../../src/lib/play-gm/evaluateContractExtensionValue";

const negotiationWorld = structuredClone(offerWorld);

negotiationWorld.players[0].age = 26;
negotiationWorld.players[0].salaryMillions = 5;

const negotiationSnapshot =
  structuredClone(negotiationWorld);

const negotiationValue =
  evaluateContractExtensionValue(
    negotiationWorld,
    extensionPlayerId,
    4
  );

const marketOffer: GMContractExtensionProposal = {
  ...validExtensionOffer,
  years: negotiationValue.recommendedYears,
  annualSalaryMillions:
    negotiationValue.recommendedAnnualSalaryMillions,
};


import {
  executeContractExtension,
  resolveContractExtensionCounteroffer,
} from "../../src/lib/play-gm/executeContractExtension";


import {
  getFranchise,
  saveFranchise,
} from "../../src/lib/play-gm/franchiseStorage";

import {
  saveFranchiseContractExtension,
  saveFranchiseExtensionCounteroffer,
} from "../../src/lib/play-gm/saveFranchiseContractExtension";

async function testExtensionPersistence() {
  const persistenceTeam = negotiationWorld.teams.find(
    team => team.id === extensionTeamId
  )!;

  const persistenceId = "extension-persistence-test";

  const persistenceDate = new Date().toISOString();

  const persistenceSave = {
    id: persistenceId,
    name: "Extension Persistence Test",
    teamId: persistenceTeam.id,
    teamName: persistenceTeam.name,
    teamAbbreviation: persistenceTeam.abbreviation,
    currentDate: negotiationWorld.currentDate,
    currentSeason: negotiationWorld.season,
    phase: "regular-season" as const,
    createdAt: persistenceDate,
    updatedAt: persistenceDate,
    revision: 0,
    universe: structuredClone(negotiationWorld),
  };

  await saveFranchise(persistenceSave);

  const initial = await getFranchise(persistenceId);

  assert.ok(initial?.universe);
  pass("Extension test franchise saved successfully");

  const saved = await saveFranchiseContractExtension(
    persistenceId,
    marketOffer,
    4,
    initial.revision ?? 0
  );

  assert.equal(
    saved.universe?.contractExtensionOffers?.at(-1)?.status,
    "accepted"
  );
  pass("Accepted extension persisted to franchise");

  assert.equal(
    saved.revision,
    (initial.revision ?? 0) + 1
  );
  pass("Successful extension increments save revision");

  const reloaded = await getFranchise(persistenceId);

  assert.deepEqual(
    reloaded?.universe?.contractExtensionOffers,
    saved.universe?.contractExtensionOffers
  );
  pass("Accepted extension survives save reload");

  assert.deepEqual(
    reloaded?.universe?.teams,
    initial.universe.teams
  );
  pass("Future extension preserves current payroll");

  assert.deepEqual(
    reloaded?.universe?.players,
    initial.universe.players
  );
  pass("Future extension preserves current player contracts");

  await assert.rejects(() =>
    saveFranchiseContractExtension(
      persistenceId,
      marketOffer,
      4,
      initial.revision ?? 0
    )
  );
  pass("Stale franchise revision rejected");

  await assert.rejects(() =>
    saveFranchiseContractExtension(
      persistenceId,
      {
        ...marketOffer,
        teamId: negotiationWorld.teams.find(
          team => team.id !== extensionTeamId
        )!.id,
      },
      4,
      saved.revision ?? 0
    )
  );
  pass("Human GM cannot extend another team's player");

  await assert.rejects(() =>
    saveFranchiseContractExtension(
      persistenceId,
      marketOffer,
      4,
      saved.revision ?? 0
    )
  );
  pass("Duplicate overlapping extension rejected");

  assert.deepEqual(
    await getFranchise(persistenceId),
    reloaded
  );
  pass("Rejected operations leave saved franchise unchanged");

  const counterId = "extension-counteroffer-test";

  await saveFranchise({
    ...persistenceSave,
    id: counterId,
    universe: structuredClone(negotiationWorld),
  });

  const counterInitial = await getFranchise(counterId);

  assert.ok(counterInitial?.universe);

  const counterSaved =
    await saveFranchiseContractExtension(
      counterId,
      {
        ...marketOffer,
        annualSalaryMillions: Number(
          (marketOffer.annualSalaryMillions * 0.75)
            .toFixed(3)
        ),
      },
      4,
      counterInitial.revision ?? 0
    );

  const storedCounter =
    counterSaved.universe?.contractExtensionOffers?.at(-1);

  assert.ok(storedCounter);
  assert.equal(storedCounter.status, "countered");
  pass("Player counteroffer persisted");

  const counterReloaded = await getFranchise(counterId);

  assert.deepEqual(
    counterReloaded?.universe?.contractExtensionOffers?.at(-1),
    storedCounter
  );
  pass("Counteroffer survives save reload");

  const resolved =
    await saveFranchiseExtensionCounteroffer(
      counterId,
      storedCounter.id,
      "accept",
      counterSaved.revision ?? 0
    );

  const resolvedOffer =
    resolved.universe?.contractExtensionOffers?.at(-1);

  assert.equal(resolvedOffer?.status, "accepted");
  pass("Counteroffer acceptance persisted");

  assert.equal(
    resolvedOffer?.annualSalaryMillions,
    storedCounter.counteroffer?.annualSalaryMillions
  );
  pass("Accepted counteroffer salary preserved");

  assert.equal(
    resolved.revision,
    (counterSaved.revision ?? 0) + 1
  );
  pass("Counteroffer resolution increments revision");

  await assert.rejects(() =>
    saveFranchiseExtensionCounteroffer(
      counterId,
      storedCounter.id,
      "accept",
      resolved.revision ?? 0
    )
  );
  pass("Duplicate counteroffer resolution rejected");

  await assert.rejects(() =>
    saveFranchiseContractExtension(
      "missing-franchise",
      marketOffer,
      4,
      0
    )
  );
  pass("Unknown franchise rejected");

  await assert.rejects(() =>
    saveFranchiseContractExtension(
      persistenceId,
      marketOffer,
      4,
      -1
    )
  );
  pass("Invalid revision rejected");

  const withdrawalId = "extension-withdrawal-test";

  await saveFranchise({
    ...persistenceSave,
    id: withdrawalId,
    universe: structuredClone(negotiationWorld),
  });

  const withdrawalInitial =
    await getFranchise(withdrawalId);

  assert.ok(withdrawalInitial?.universe);

  const withdrawalSaved =
    await saveFranchiseContractExtension(
      withdrawalId,
      {
        ...marketOffer,
        annualSalaryMillions: Number(
          (marketOffer.annualSalaryMillions * 0.75)
            .toFixed(3)
        ),
      },
      4,
      withdrawalInitial.revision ?? 0
    );

  const withdrawalOffer =
    withdrawalSaved.universe!.contractExtensionOffers!.at(-1)!;

  const withdrawn =
    await saveFranchiseExtensionCounteroffer(
      withdrawalId,
      withdrawalOffer.id,
      "withdraw",
      withdrawalSaved.revision ?? 0
    );

  assert.equal(
    withdrawn.universe?.contractExtensionOffers?.at(-1)?.status,
    "withdrawn"
  );
  pass("Counteroffer withdrawal persisted");

  assert.deepEqual(
    withdrawn.universe?.transactions,
    negotiationWorld.transactions
  );
  pass("Withdrawal creates no signing transaction");

  console.log();
  console.log("CONTRACT EXTENSION PERSISTENCE: PASS");
}

testExtensionPersistence().catch(error => {
  console.error(error);
  process.exit(1);
});
