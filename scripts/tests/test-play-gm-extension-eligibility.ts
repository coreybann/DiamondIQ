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

const extensionSnapshot = structuredClone(extensionWorld);

assert.equal(
  evaluateContractExtensionEligibility(
    extensionWorld,
    extensionTeamId,
    extensionPlayerId
  ).eligible,
  true
);
pass("Controlled MLB player eligible for extension");

assert.equal(
  evaluateContractExtensionEligibility(
    extensionWorld,
    -1,
    extensionPlayerId
  ).eligible,
  false
);
pass("Unknown organization rejected");

assert.equal(
  evaluateContractExtensionEligibility(
    extensionWorld,
    extensionTeamId,
    -1
  ).eligible,
  false
);
pass("Unknown player rejected");

assert.equal(
  evaluateContractExtensionEligibility(
    extensionWorld,
    extensionWorld.teams.find(
      team => team.id !== extensionTeamId
    )!.id,
    extensionPlayerId
  ).eligible,
  false
);
pass("Another organization cannot extend player");

const extensionCases = [
  {
    label: "Free agent rejected",
    change: (world: GMUniverse) => {
      world.players[0].rosterStatus = "free-agent";
      world.players[0].organizationId = null;
    },
  },
  {
    label: "Designated player rejected",
    change: (world: GMUniverse) => {
      world.players[0].rosterStatus =
        "designated-for-assignment";
    },
  },
  {
    label: "Non-40-man player rejected",
    change: (world: GMUniverse) => {
      world.players[0].onFortyMan = false;
      world.players[0].onActiveRoster = false;
      world.players[0].rosterStatus = "minor-league";
    },
  },
  {
    label: "Missing organization membership rejected",
    change: (world: GMUniverse) => {
      const team = world.teams.find(
        entry => entry.id === extensionTeamId
      )!;
      team.playerIds = team.playerIds.filter(
        id => id !== extensionPlayerId
      );
    },
  },
  {
    label: "Invalid existing contract rejected",
    change: (world: GMUniverse) => {
      world.players[0].contractTerms = {
        startSeason: 2027,
        endSeason: 2026,
        guaranteedYears: 1,
        annualSalaryMillions: 5,
        signedDate: world.currentDate,
        source: "simulated-contract",
      };
    },
  },
];

for (const entry of extensionCases) {
  const world = structuredClone(extensionWorld);
  entry.change(world);

  assert.equal(
    evaluateContractExtensionEligibility(
      world,
      extensionTeamId,
      extensionPlayerId
    ).eligible,
    false
  );

  pass(entry.label);
}

const extensionMinor = structuredClone(extensionWorld);

extensionMinor.players[0].minorLeagueContract = {
  modelVersion: 1,
  teamId: extensionTeamId,
  signedDate: extensionMinor.currentDate,
  startSeason: extensionMinor.season,
  endSeason: extensionMinor.season,
  minorLeagueSalaryMillions: 0.04,
  majorLeagueSalaryMillions: 0.8,
  nonRosterInvitation: true,
  status: "active",
};

assert.equal(
  evaluateContractExtensionEligibility(
    extensionMinor,
    extensionTeamId,
    extensionPlayerId
  ).eligible,
  false
);
pass("Active minor league contract rejected");

const extensionPending = structuredClone(extensionWorld);

extensionPending.contractExtensionOffers = [{
  id: "test-extension",
  modelVersion: 1,
  playerId: extensionPlayerId,
  teamId: extensionTeamId,
  offeredDate: extensionPending.currentDate,
  startSeason: extensionPending.season + 1,
  years: 4,
  annualSalaryMillions: 10,
  status: "pending",
  decisionDate: null,
}];

assert.equal(
  evaluateContractExtensionEligibility(
    extensionPending,
    extensionTeamId,
    extensionPlayerId
  ).eligible,
  false
);
pass("Duplicate active negotiation rejected");

extensionPending.contractExtensionOffers[0].status =
  "countered";

assert.equal(
  evaluateContractExtensionEligibility(
    extensionPending,
    extensionTeamId,
    extensionPlayerId
  ).eligible,
  false
);
pass("Existing counteroffer protected");

extensionPending.contractExtensionOffers[0].status =
  "rejected";

assert.equal(
  evaluateContractExtensionEligibility(
    extensionPending,
    extensionTeamId,
    extensionPlayerId
  ).eligible,
  true
);
pass("Rejected offer permits future negotiation");

const extensionInjured = structuredClone(extensionWorld);
extensionInjured.players[0].rosterStatus = "injured";
extensionInjured.players[0].onActiveRoster = false;

assert.equal(
  evaluateContractExtensionEligibility(
    extensionInjured,
    extensionTeamId,
    extensionPlayerId
  ).eligible,
  true
);
pass("Injured 40-man player remains extension eligible");

assert.deepEqual(extensionWorld, extensionSnapshot);
pass("Eligibility evaluation preserves original universe");

console.log();
console.log("CONTRACT EXTENSION ELIGIBILITY: PASS");
