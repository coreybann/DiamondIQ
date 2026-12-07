import {
  createSimulatedDraftCalendar,
  validateDraftCalendar,
  getScheduledDraftStatus,
  synchronizeAmateurDraftCalendar,
} from "../../src/lib/play-gm/amateurDraftCalendar";

import type {
  GMDraftPick,
  GMDraftSigningRecord,
} from "../../src/lib/play-gm/amateurDraftTypes";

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

const calendar =
  createSimulatedDraftCalendar(2027);

validateDraftCalendar(calendar);

assert.equal(calendar.source, "simulated");
assert.equal(calendar.season, 2027);

pass("Annual simulated draft calendar created");

assert.equal(
  getScheduledDraftStatus(
    calendar,
    "2026-12-05"
  ),
  "scheduled"
);

pass("Pre-scouting offseason recognized");

assert.equal(
  getScheduledDraftStatus(
    calendar,
    calendar.scoutingStartDate
  ),
  "scouting"
);

pass("Annual amateur scouting period begins");

assert.equal(
  getScheduledDraftStatus(
    calendar,
    calendar.draftStartDate
  ),
  "in-progress"
);

assert.equal(
  getScheduledDraftStatus(
    calendar,
    calendar.draftEndDate
  ),
  "in-progress"
);

pass("Draft selection dates recognized");

assert.equal(
  getScheduledDraftStatus(
    calendar,
    "2027-07-13"
  ),
  "signing-period"
);

assert.equal(
  getScheduledDraftStatus(
    calendar,
    calendar.signingDeadline
  ),
  "signing-period"
);

pass("Draft signing period includes deadline");

assert.equal(
  getScheduledDraftStatus(
    calendar,
    "2027-08-02"
  ),
  "completed"
);

pass("Post-deadline calendar phase recognized");

const initialized =
  synchronizeAmateurDraftCalendar(
    universe,
    calendar
  );

assert.equal(
  initialized.amateurDraft!.status,
  "scouting"
);

assert.equal(
  initialized.amateurDraft!.draftStartDate,
  calendar.draftStartDate
);

pass("Draft calendar persisted in franchise");

assert.equal(
  synchronizeAmateurDraftCalendar(
    initialized,
    calendar
  ),
  initialized
);

pass("Repeated calendar synchronization is idempotent");

const draftDay =
  synchronizeAmateurDraftCalendar(
    {
      ...initialized,
      currentDate: calendar.draftStartDate,
    },
    calendar
  );

assert.equal(
  draftDay.amateurDraft!.status,
  "in-progress"
);

pass("Draft automatically enters selection phase");

const overdue =
  synchronizeAmateurDraftCalendar(
    {
      ...draftDay,
      currentDate: "2027-08-02",
    },
    calendar
  );

assert.equal(
  overdue.amateurDraft!.status,
  "in-progress"
);

pass("Missing draft selections prevent premature completion");

const pick: GMDraftPick = {
  id: "2027-pick-1",
  season: 2027,
  round: 1,
  overallPick: 1,
  originalTeamId: universe.teams[0].id,
  selectingTeamId: universe.teams[0].id,
  slotValueMillions: null,
  status: "selected",
  prospectId: "2027-prospect-1",
  selectionDate: calendar.draftStartDate,
};

const pendingSigning: GMDraftSigningRecord = {
  prospectId: pick.prospectId!,
  pickId: pick.id,
  teamId: pick.selectingTeamId,
  status: "pending",
  signingBonusMillions: null,
  signedDate: null,
  playerId: null,
};

const selected: GMUniverse = {
  ...overdue,
  amateurDraft: {
    ...overdue.amateurDraft!,
    picks: [pick],
    signings: [pendingSigning],
  },
};

const signing =
  synchronizeAmateurDraftCalendar(
    selected,
    calendar
  );

assert.equal(
  signing.amateurDraft!.status,
  "signing-period"
);

pass("Unresolved signings prevent draft completion");

const completed =
  synchronizeAmateurDraftCalendar(
    {
      ...signing,
      amateurDraft: {
        ...signing.amateurDraft!,
        signings: [{
          ...pendingSigning,
          status: "unsigned",
        }],
      },
    },
    calendar
  );

assert.equal(
  completed.amateurDraft!.status,
  "completed"
);

pass("Resolved draft completes after signing deadline");

assert.throws(() =>
  synchronizeAmateurDraftCalendar(
    {
      ...completed,
      currentDate: calendar.draftStartDate,
    },
    calendar
  )
);

pass("Backward draft phase transitions rejected");

assert.throws(() =>
  validateDraftCalendar({
    ...calendar,
    signingDeadline: "2027-07-01",
  })
);

assert.throws(() =>
  validateDraftCalendar({
    ...calendar,
    draftStartDate: "2027-02-30",
  })
);

assert.throws(() =>
  synchronizeAmateurDraftCalendar(
    universe,
    createSimulatedDraftCalendar(2028)
  )
);

assert.throws(() =>
  synchronizeAmateurDraftCalendar(
    initialized,
    {
      ...calendar,
      draftStartDate: "2027-07-10",
    }
  )
);

pass("Invalid or conflicting draft calendars rejected");

assert.deepEqual(
  JSON.parse(JSON.stringify(completed)).amateurDraft,
  completed.amateurDraft
);

pass("Draft calendar survives save serialization");

assert.deepEqual(completed.players, universe.players);
assert.deepEqual(completed.teams, universe.teams);
assert.deepEqual(
  completed.transactions,
  universe.transactions
);

assert.deepEqual(universe, original);

pass("Original universe, ownership and finances preserved");

console.log("Scouting begins:", calendar.scoutingStartDate);
console.log("Draft begins:", calendar.draftStartDate);
console.log("Draft ends:", calendar.draftEndDate);
console.log("Signing deadline:", calendar.signingDeadline);

console.log("ALL 16 DRAFT CALENDAR CHECKS PASSED");
