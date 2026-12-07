import {
  recordAmateurScouting,
  getAmateurScoutingReport,
} from "../../src/lib/play-gm/recordAmateurScouting";

import {
  generateAmateurDraftClass,
} from "../../src/lib/play-gm/generateAmateurDraftClass";

import {
  createSimulatedDraftCalendar,
  synchronizeAmateurDraftCalendar,
} from "../../src/lib/play-gm/amateurDraftCalendar";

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


const original = structuredClone(universe);

const seed = "scouting-persistence-test";

const scoutingUniverse =
  generateAmateurDraftClass(
    synchronizeAmateurDraftCalendar(
      universe,
      createSimulatedDraftCalendar(universe.season)
    ),
    seed
  );

const snapshot = structuredClone(scoutingUniverse);

const prospect =
  scoutingUniverse.amateurDraft!.prospects.find(
    item => item.potentialTalent! >= 60
  )!;

const teamId = universe.teams[0].id;
const otherTeamId = universe.teams[1].id;

assert.equal(
  getAmateurScoutingReport(
    scoutingUniverse,
    prospect.id,
    teamId
  ),
  null
);

pass("Unscouted prospects have no stored report");

const first = recordAmateurScouting(
  scoutingUniverse,
  prospect.id,
  teamId,
  seed
);

assert.equal(first.observationAdded, true);
assert.equal(first.report.observationCount, 1);
assert.equal(first.report.scoutingQuality, 50);

assert.equal(
  first.universe.amateurDraft!.scoutingReports.length,
  1
);

pass("Initial scouting observation persisted");

assert.deepEqual(
  getAmateurScoutingReport(
    first.universe,
    prospect.id,
    teamId
  ),
  first.report
);

pass("Stored scouting reports retrieved correctly");

const repeated = recordAmateurScouting(
  first.universe,
  prospect.id,
  teamId,
  seed
);

assert.equal(repeated.observationAdded, false);
assert.equal(repeated.universe, first.universe);
assert.deepEqual(repeated.report, first.report);

pass("Repeated same-day scouting cannot increase confidence");

const changedQuality = recordAmateurScouting(
  first.universe,
  prospect.id,
  teamId,
  seed,
  100
);

assert.deepEqual(
  changedQuality.report,
  first.report
);

pass("Same-day scouting quality changes cannot reroll reports");

const second = recordAmateurScouting(
  {
    ...first.universe,
    currentDate: "2027-03-26",
  },
  prospect.id,
  teamId,
  seed
);

assert.equal(second.observationAdded, true);
assert.equal(second.report.observationCount, 2);

assert.ok(
  second.report.confidence >
  first.report.confidence
);

pass("Additional scouting days improve confidence");

assert.equal(
  second.universe.amateurDraft!.scoutingReports.length,
  1
);

pass("Updated evaluations replace existing reports");

const independent = recordAmateurScouting(
  second.universe,
  prospect.id,
  otherTeamId,
  seed
);

assert.equal(
  independent.report.observationCount,
  1
);

assert.equal(
  independent.universe.amateurDraft!.scoutingReports.length,
  2
);

assert.deepEqual(
  getAmateurScoutingReport(
    independent.universe,
    prospect.id,
    teamId
  ),
  second.report
);

pass("Organizations maintain independent scouting histories");

const reloaded = JSON.parse(
  JSON.stringify(independent.universe)
) as GMUniverse;

assert.deepEqual(
  getAmateurScoutingReport(
    reloaded,
    prospect.id,
    teamId
  ),
  second.report
);

pass("Scouting observations survive save serialization");

const legacyReport = {
  ...first.report,
};

delete legacyReport.observationCount;
delete legacyReport.scoutingQuality;

const legacy: GMUniverse = {
  ...first.universe,
  currentDate: "2027-03-26",
  amateurDraft: {
    ...first.universe.amateurDraft!,
    scoutingReports: [legacyReport],
  },
};

const migrated = recordAmateurScouting(
  legacy,
  prospect.id,
  teamId,
  seed
);

assert.equal(
  migrated.report.observationCount,
  2
);

pass("Legacy scouting reports remain compatible");

const capped: GMUniverse = {
  ...first.universe,
  currentDate: "2027-03-26",
  amateurDraft: {
    ...first.universe.amateurDraft!,
    scoutingReports: [{
      ...first.report,
      observationCount: 100,
    }],
  },
};

const cappedResult = recordAmateurScouting(
  capped,
  prospect.id,
  teamId,
  seed
);

assert.equal(cappedResult.observationAdded, false);
assert.equal(cappedResult.report.observationCount, 100);

pass("Maximum scouting observation limit enforced");

assert.throws(() =>
  recordAmateurScouting(
    {
      ...second.universe,
      currentDate: "2027-03-24",
    },
    prospect.id,
    teamId,
    seed
  )
);

pass("Backward scouting observations rejected");

assert.throws(() =>
  recordAmateurScouting(
    {
      ...first.universe,
      amateurDraft: {
        ...first.universe.amateurDraft!,
        scoutingReports: [
          first.report,
          first.report,
        ],
      },
    },
    prospect.id,
    teamId,
    seed
  )
);

pass("Duplicate stored scouting reports rejected");

assert.throws(() =>
  recordAmateurScouting(
    scoutingUniverse,
    "unknown-prospect",
    teamId,
    seed
  )
);

assert.throws(() =>
  recordAmateurScouting(
    scoutingUniverse,
    prospect.id,
    -1,
    seed
  )
);

assert.throws(() =>
  recordAmateurScouting(
    scoutingUniverse,
    prospect.id,
    teamId,
    seed,
    101
  )
);

pass("Invalid scouting requests rejected");

assert.throws(() =>
  recordAmateurScouting(
    {
      ...first.universe,
      amateurDraft: {
        ...first.universe.amateurDraft!,
        status: "completed",
      },
    },
    prospect.id,
    teamId,
    seed
  )
);

pass("Scouting cannot continue after draft completion");

assert.deepEqual(
  independent.universe.players,
  universe.players
);

assert.deepEqual(
  independent.universe.teams,
  universe.teams
);

assert.deepEqual(
  independent.universe.transactions,
  universe.transactions
);

assert.deepEqual(
  independent.universe.amateurDraft!.prospects,
  scoutingUniverse.amateurDraft!.prospects
);

assert.deepEqual(scoutingUniverse, snapshot);
assert.deepEqual(universe, original);

pass("Original talent, ownership and finances preserved");

console.log(
  "Initial confidence:",
  first.report.confidence
);

console.log(
  "Updated confidence:",
  second.report.confidence
);

console.log(
  "Stored scouting reports:",
  independent.universe.amateurDraft!.scoutingReports.length
);

console.log("ALL 16 SCOUTING PERSISTENCE CHECKS PASSED");
