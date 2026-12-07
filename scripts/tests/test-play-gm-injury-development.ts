import {
  evaluateInjuryDevelopmentImpact,
} from "../../src/lib/play-gm/evaluateInjuryDevelopmentImpact";

import {
  createPlayerDevelopmentRecord,
} from "../../src/lib/play-gm/initializePlayerDevelopment";

import {
  createSimulationRandom,
} from "../../src/lib/play-gm/simulationRandom";

import type {
  GMPlayerInjury,
} from "../../src/lib/play-gm/playerHealthTypes";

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


const player: GMPlayer = {
  ...players[0],
  age: 25,
  position: "SS",
};

const record = {
  ...createPlayerDevelopmentRecord(
    player,
    universe.season
  ),
  baselineTalent: 55,
  currentTalent: 55,
  potentialTalent: 65,
  careerPeakTalent: 55,
};

const injury: GMPlayerInjury = {
  id: "development-injury-test",
  playerId: player.id,
  teamIdAtInjury: player.organizationId!,
  injuryName: "Test ligament injury",
  category: "ligament",
  severity: "severe",
  injuryDate: "2027-04-01",
  estimatedRecoveryDate: "2027-07-01",
  actualRecoveryDate: "2027-07-01",
  status: "recovered",
  source: "simulated",
};

const originalPlayer = structuredClone(player);
const originalRecord = structuredClone(record);
const originalInjury = structuredClone(injury);

assert.equal(
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    { ...injury, severity: "minor" },
    () => 0
  ),
  null
);

pass("Minor injuries avoid permanent talent penalties");

assert.equal(
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    {
      ...injury,
      status: "active",
      actualRecoveryDate: null,
    },
    () => 0
  ),
  null
);

pass("Active injuries await completed recovery");

const severe = evaluateInjuryDevelopmentImpact(
  player, record, injury, () => 0
)!;

assert.ok(severe.updatedTalent < 55);
assert.ok(severe.updatedPotential < 65);

pass("Significant injuries can reduce talent and potential");

const moderate = evaluateInjuryDevelopmentImpact(
  player,
  record,
  { ...injury, severity: "moderate" },
  () => 0
)!;

assert.ok(
  moderate.talentLoss < severe.talentLoss
);

pass("Moderate injuries produce smaller development impacts");

const seasonEnding =
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    { ...injury, severity: "season-ending" },
    () => 0
  )!;

assert.ok(
  seasonEnding.talentLoss > severe.talentLoss
);

pass("Season-ending injuries produce greater potential impacts");

assert.equal(
  evaluateInjuryDevelopmentImpact(
    player, record, injury, () => 0.99
  ),
  null
);

pass("Permanent injury regression is not guaranteed");

const veteran =
  evaluateInjuryDevelopmentImpact(
    { ...player, age: 37 },
    record,
    injury,
    () => 0
  )!;

assert.ok(
  veteran.talentLoss > severe.talentLoss
);

pass("Older players face greater injury regression risk");

const pitcher =
  evaluateInjuryDevelopmentImpact(
    { ...player, position: "SP" },
    { ...record, role: "pitcher" },
    injury,
    () => 0
  )!;

assert.ok(
  pitcher.talentLoss > severe.talentLoss
);

pass("Pitchers receive additional ligament injury risk");

const shortRecovery =
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    {
      ...injury,
      actualRecoveryDate: "2027-04-10",
    },
    () => 0.32
  );

const longRecovery =
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    {
      ...injury,
      actualRecoveryDate: "2028-04-01",
    },
    () => 0.32
  );

assert.equal(shortRecovery, null);
assert.ok(longRecovery);

pass("Longer recovery increases regression probability");

const floor =
  evaluateInjuryDevelopmentImpact(
    player,
    {
      ...record,
      currentTalent: 20.5,
      potentialTalent: 20.5,
    },
    injury,
    () => 0
  )!;

assert.equal(floor.updatedTalent, 20);
assert.ok(
  floor.updatedPotential >= floor.updatedTalent
);

pass("Injury regression respects talent rating boundaries");

assert.equal(
  evaluateInjuryDevelopmentImpact(
    player,
    { ...record, currentTalent: null },
    injury,
    () => 0
  ),
  null
);

pass("Unrated players avoid fabricated injury adjustments");

assert.throws(() =>
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    { ...injury, playerId: -1 },
    () => 0
  )
);

assert.throws(() =>
  evaluateInjuryDevelopmentImpact(
    player,
    { ...record, currentTalent: 90 },
    injury,
    () => 0
  )
);

assert.throws(() =>
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    {
      ...injury,
      actualRecoveryDate: "2027-01-01",
    },
    () => 0
  )
);

assert.throws(() =>
  evaluateInjuryDevelopmentImpact(
    player, record, injury, () => 1
  )
);

pass("Invalid injury development inputs rejected");

const first =
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    injury,
    createSimulationRandom("injury-development")
  );

const second =
  evaluateInjuryDevelopmentImpact(
    player,
    record,
    injury,
    createSimulationRandom("injury-development")
  );

assert.deepEqual(first, second);

pass("Seeded injury development impacts reproducible");

assert.deepEqual(player, originalPlayer);
assert.deepEqual(record, originalRecord);
assert.deepEqual(injury, originalInjury);

pass("Original player, development and injury records preserved");

console.log(
  "Moderate injury talent loss:",
  moderate.talentLoss.toFixed(2)
);

console.log(
  "Severe injury talent loss:",
  severe.talentLoss.toFixed(2)
);

console.log(
  "Season-ending injury talent loss:",
  seasonEnding.talentLoss.toFixed(2)
);

console.log(
  "Veteran severe injury talent loss:",
  veteran.talentLoss.toFixed(2)
);

console.log(
  "Pitcher severe injury talent loss:",
  pitcher.talentLoss.toFixed(2)
);

console.log("ALL 14 INJURY DEVELOPMENT CHECKS PASSED");
