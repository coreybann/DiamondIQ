import {
  generateAmateurDraftClass,
  DEFAULT_DRAFT_CLASS_SIZE,
} from "../../src/lib/play-gm/generateAmateurDraftClass";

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

const seed = "draft-generation-test";

const generated = generateAmateurDraftClass(
  universe,
  seed
);

const prospects =
  generated.amateurDraft!.prospects;

assert.equal(DEFAULT_DRAFT_CLASS_SIZE, 900);
assert.equal(prospects.length, 900);

pass("Complete annual amateur draft class generated");

assert.equal(
  new Set(prospects.map(player => player.id)).size,
  prospects.length
);

assert.equal(
  new Set(prospects.map(player => player.name)).size,
  prospects.length
);

pass("Unique amateur prospect identifiers and names");

const professionalNames = new Set(
  universe.players.map(
    player => player.name.trim().toLowerCase()
  )
);

assert.ok(
  prospects.every(
    player => !professionalNames.has(
      player.name.toLowerCase()
    )
  )
);

pass("Existing professional player names protected");

assert.ok(
  prospects.every(
    player =>
      player.draftSeason === universe.season &&
      player.status === "available" &&
      player.draftedByTeamId === null &&
      player.signedPlayerId === null
  )
);

pass("Prospects remain available and unsigned");

assert.ok(
  prospects.every(
    player =>
      player.currentTalent! >= 20 &&
      player.potentialTalent! <= 80 &&
      player.currentTalent! <= player.potentialTalent!
  )
);

pass("Current talent and potential ratings remain valid");

assert.ok(
  prospects.some(
    player => player.potentialTalent! >= 70
  )
);

assert.ok(
  prospects.some(
    player => player.potentialTalent! < 40
  )
);

pass("Draft class contains varied talent tiers");

const backgrounds = [
  "high-school",
  "junior-college",
  "four-year-college",
];

for (const background of backgrounds) {
  assert.ok(
    prospects.some(
      player => player.background === background
    )
  );
}

pass("All amateur backgrounds represented");

assert.ok(
  prospects.every(player =>
    player.background === "high-school"
      ? player.age >= 17 && player.age <= 19
      : player.background === "junior-college"
        ? player.age >= 18 && player.age <= 21
        : player.age >= 21 && player.age <= 23
  )
);

pass("Amateur ages match player backgrounds");

assert.equal(
  new Set(
    prospects.map(player => player.position)
  ).size,
  10
);

pass("All modeled draft positions represented");

assert.ok(
  prospects.every(
    player =>
      !["C", "2B", "3B", "SS"].includes(
        player.position
      ) ||
      player.throws === "R"
  )
);

pass("Defensive throwing handedness restrictions respected");

assert.deepEqual(
  generateAmateurDraftClass(universe, seed),
  generated
);

pass("Seeded draft generation reproducible");

const different = generateAmateurDraftClass(
  universe,
  "different-franchise"
);

assert.notDeepEqual(
  different.amateurDraft!.prospects,
  prospects
);

pass("Independent franchise draft classes supported");

assert.equal(
  generateAmateurDraftClass(
    generated,
    "different-seed"
  ),
  generated
);

pass("Existing draft classes cannot be regenerated");

const nextSeason = generateAmateurDraftClass(
  {
    ...universe,
    season: universe.season + 1,
    currentDate: "2028-03-25",
  },
  seed
);

assert.notDeepEqual(
  nextSeason.amateurDraft!.prospects,
  prospects
);

pass("Different seasons generate independent draft classes");

assert.throws(() =>
  generateAmateurDraftClass(universe, "")
);

assert.throws(() =>
  generateAmateurDraftClass(universe, seed, 599)
);

assert.throws(() =>
  generateAmateurDraftClass(universe, seed, 2001)
);

assert.throws(() =>
  generateAmateurDraftClass(
    {
      ...generated,
      amateurDraft: {
        ...generated.amateurDraft!,
        prospects: [],
        status: "in-progress",
      },
    },
    seed
  )
);

pass("Invalid draft generation requests rejected");

assert.deepEqual(
  JSON.parse(
    JSON.stringify(generated)
  ).amateurDraft,
  generated.amateurDraft
);

pass("Amateur draft class survives save serialization");

assert.deepEqual(generated.players, universe.players);
assert.deepEqual(generated.teams, universe.teams);
assert.deepEqual(
  generated.transactions,
  universe.transactions
);

assert.deepEqual(universe, original);

pass("Original universe, ownership and finances preserved");

console.log("Total prospects:", prospects.length);

for (const background of backgrounds) {
  console.log(
    background + ":",
    prospects.filter(
      player => player.background === background
    ).length
  );
}

console.log(
  "Pitchers:",
  prospects.filter(
    player => ["SP", "RP"].includes(player.position)
  ).length
);

console.log(
  "70+ potential prospects:",
  prospects.filter(
    player => player.potentialTalent! >= 70
  ).length
);

console.log(
  "60+ potential prospects:",
  prospects.filter(
    player => player.potentialTalent! >= 60
  ).length
);

console.log("ALL 17 DRAFT GENERATION CHECKS PASSED");
