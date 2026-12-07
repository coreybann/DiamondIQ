import {
  initializeDevelopmentTalent,
  evaluatePlayerPotential,
} from "../../src/lib/play-gm/initializeDevelopmentTalent";

import {
  LEAGUE_AVERAGE_RATES,
} from "../../src/lib/play-gm/playerPerformanceProfiles";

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

const hitter = players.find(
  player =>
    !["P", "SP", "RP", "CP"]
      .includes(player.position.toUpperCase())
)!;

const pitcher = players.find(
  player =>
    ["P", "SP", "RP", "CP"]
      .includes(player.position.toUpperCase())
)!;

assert.ok(hitter);
assert.ok(pitcher);

assert.equal(
  evaluatePlayerPotential(
    { ...hitter, age: 19, prospectProjectionScore: null },
    40
  ),
  55
);

pass("Young players receive development upside");

assert.equal(
  evaluatePlayerPotential(
    { ...hitter, age: 25, prospectProjectionScore: null },
    50
  ),
  55
);

pass("Developing players receive moderate upside");

assert.equal(
  evaluatePlayerPotential(
    { ...hitter, age: 34, prospectProjectionScore: null },
    60
  ),
  60
);

pass("Veteran potential avoids artificial growth");

assert.equal(
  evaluatePlayerPotential(
    { ...hitter, age: 19, prospectProjectionScore: 70 },
    40
  ),
  70
);

pass("Available prospect projection informs potential");

assert.equal(
  evaluatePlayerPotential(
    { ...hitter, age: 20 },
    78
  ),
  80
);

pass("Potential remains within rating bounds");

assert.equal(
  evaluatePlayerPotential(
    { ...hitter, age: null },
    50
  ),
  50
);

pass("Unknown ages avoid fabricated growth");

assert.throws(() =>
  evaluatePlayerPotential(hitter, 100)
);

assert.throws(() =>
  evaluatePlayerPotential(
    { ...hitter, age: -1 },
    50
  )
);

pass("Invalid potential inputs rejected");

const prospect: GMPlayer = {
  ...hitter,
  id: 990001,
  name: "Test Prospect",
  age: 19,
  organizationId: null,
  rosterStatus: "free-agent",
  onActiveRoster: false,
  onFortyMan: false,
  prospectProjectionScore: 65,
};

const unknown: GMPlayer = {
  ...prospect,
  id: 990002,
  name: "Unknown Talent",
  prospectProjectionScore: null,
};

const expanded: GMUniverse = {
  ...universe,
  players: [
    ...universe.players,
    prospect,
    unknown,
  ],
};

const talentProfiles = {
  ...profiles,
  hitting: new Map(profiles.hitting),
  pitching: new Map(profiles.pitching),
};

talentProfiles.hitting.set(hitter.id, {
  playerId: hitter.id,
  sampleSize: 600,
  source: "observed",
  rates: { ...LEAGUE_AVERAGE_RATES },
});

talentProfiles.pitching.set(pitcher.id, {
  playerId: pitcher.id,
  sampleSize: 500,
  source: "regressed",
  rates: { ...LEAGUE_AVERAGE_RATES },
});

const initialized =
  initializeDevelopmentTalent(
    expanded,
    talentProfiles
  );

const records =
  initialized.playerDevelopment!.records;

const hitterRecord = records.find(
  row => row.playerId === hitter.id
)!;

const pitcherRecord = records.find(
  row => row.playerId === pitcher.id
)!;

assert.equal(hitterRecord.baselineTalent, 50);
assert.equal(hitterRecord.currentTalent, 50);
assert.equal(hitterRecord.careerPeakTalent, 50);
assert.equal(hitterRecord.ratingSource, "observed");

pass("Observed hitter talent initialized");

assert.equal(pitcherRecord.currentTalent, 50);
assert.equal(pitcherRecord.ratingSource, "projected");

pass("Regressed pitching talent initialized");

const prospectRecord = records.find(
  row => row.playerId === prospect.id
)!;

assert.equal(prospectRecord.currentTalent, 47);
assert.equal(prospectRecord.potentialTalent, 65);
assert.equal(prospectRecord.ratingSource, "projected");

pass("Prospect current talent and potential separated");

const unknownRecord = records.find(
  row => row.playerId === unknown.id
)!;

assert.equal(unknownRecord.currentTalent, null);
assert.equal(unknownRecord.potentialTalent, null);
assert.equal(unknownRecord.ratingSource, "unknown");

pass("Missing performance evidence remains unknown");

const changed = structuredClone(initialized);

changed.playerDevelopment!.records.find(
  row => row.playerId === hitter.id
)!.currentTalent = 57;

const repeated =
  initializeDevelopmentTalent(
    changed,
    talentProfiles
  );

assert.equal(
  repeated.playerDevelopment!.records.find(
    row => row.playerId === hitter.id
  )!.currentTalent,
  57
);

pass("Existing developed talent is not overwritten");

assert.equal(
  initializeDevelopmentTalent(
    initialized,
    talentProfiles
  ),
  initialized
);

pass("Repeated talent initialization is idempotent");

assert.ok(
  records.every(
    row =>
      row.currentTalent === null ||
      (
        row.potentialTalent !== null &&
        row.potentialTalent >= row.currentTalent &&
        row.potentialTalent <= 80
      )
  )
);

pass("Talent and potential ratings remain consistent");

assert.deepEqual(
  initialized.players,
  expanded.players
);

assert.deepEqual(
  initialized.teams,
  universe.teams
);

assert.deepEqual(universe, original);

pass("Ownership, finances and original universe preserved");

console.log(
  "Rated players:",
  records.filter(
    row => row.currentTalent !== null
  ).length
);

console.log(
  "Unrated players:",
  records.filter(
    row => row.currentTalent === null
  ).length
);

console.log("ALL 15 PLAYER POTENTIAL CHECKS PASSED");
