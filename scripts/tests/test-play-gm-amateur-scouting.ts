import {
  evaluateAmateurProspect,
  calculateScoutingConfidence,
} from "../../src/lib/play-gm/evaluateAmateurProspect";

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

const seed = "amateur-scouting-test";

const scoutingUniverse =
  generateAmateurDraftClass(
    synchronizeAmateurDraftCalendar(
      universe,
      createSimulatedDraftCalendar(universe.season)
    ),
    seed
  );

const draft = scoutingUniverse.amateurDraft!;

const prospect = draft.prospects.find(
  item => item.potentialTalent! >= 60
)!;

const teamId = universe.teams[0].id;
const otherTeamId = universe.teams[1].id;

const options = {
  scoutingQuality: 50,
  observationCount: 1,
};

const report = evaluateAmateurProspect(
  scoutingUniverse,
  prospect.id,
  teamId,
  seed,
  options
);

assert.equal(report.prospectId, prospect.id);
assert.equal(report.teamId, teamId);
assert.equal(
  report.evaluatedDate,
  scoutingUniverse.currentDate
);

pass("Team-specific amateur scouting report generated");

assert.ok(
  report.currentTalentEstimate! >= 20 &&
  report.currentTalentEstimate! <= 80 &&
  report.potentialTalentEstimate! >=
    report.currentTalentEstimate! &&
  report.potentialTalentEstimate! <= 80
);

pass("Scouting estimates remain within valid rating bounds");

assert.ok(
  report.currentTalentEstimate !== prospect.currentTalent ||
  report.potentialTalentEstimate !== prospect.potentialTalent
);

pass("Scouting estimates differ from hidden true talent");

assert.deepEqual(
  evaluateAmateurProspect(
    scoutingUniverse,
    prospect.id,
    teamId,
    seed,
    options
  ),
  report
);

pass("Repeated evaluations cannot reroll scouting estimates");

const otherReport = evaluateAmateurProspect(
  scoutingUniverse,
  prospect.id,
  otherTeamId,
  seed,
  options
);

assert.ok(
  otherReport.currentTalentEstimate !==
    report.currentTalentEstimate ||
  otherReport.potentialTalentEstimate !==
    report.potentialTalentEstimate
);

pass("Different organizations receive independent evaluations");

const highSchool = draft.prospects.find(
  item => item.background === "high-school"
)!;

const college = draft.prospects.find(
  item => item.background === "four-year-college"
)!;

assert.ok(
  calculateScoutingConfidence(college, options) >
  calculateScoutingConfidence(highSchool, options)
);

pass("College prospects have greater initial scouting confidence");

const advancedOptions = {
  scoutingQuality: 90,
  observationCount: 16,
};

const advanced = evaluateAmateurProspect(
  scoutingUniverse,
  prospect.id,
  teamId,
  seed,
  advancedOptions
);

assert.ok(
  advanced.confidence > report.confidence
);

pass("Improved scouting resources increase confidence");

function totalError(
  evaluation: typeof report
): number {
  return (
    Math.abs(
      evaluation.currentTalentEstimate! -
      prospect.currentTalent!
    ) +
    Math.abs(
      evaluation.potentialTalentEstimate! -
      prospect.potentialTalent!
    )
  );
}

assert.ok(
  totalError(advanced) <= totalError(report)
);

pass("Additional scouting improves rating accuracy");

assert.ok(
  calculateScoutingConfidence(
    prospect,
    {
      scoutingQuality: 100,
      observationCount: 100,
    }
  ) <= 95
);

pass("Scouting never guarantees perfect knowledge");

assert.ok(report.notes.length > 0);

pass("Scouting reports include evaluation notes");

const unknownUniverse: GMUniverse = {
  ...scoutingUniverse,
  amateurDraft: {
    ...draft,
    prospects: draft.prospects.map(
      item => item.id === prospect.id
        ? {
            ...item,
            currentTalent: null,
            potentialTalent: null,
          }
        : item
    ),
  },
};

const unknown = evaluateAmateurProspect(
  unknownUniverse,
  prospect.id,
  teamId,
  seed
);

assert.equal(unknown.currentTalentEstimate, null);
assert.equal(unknown.potentialTalentEstimate, null);

pass("Unknown talent is not fabricated");

for (const invalid of [
  { scoutingQuality: -1, observationCount: 1 },
  { scoutingQuality: 101, observationCount: 1 },
  { scoutingQuality: 50, observationCount: 0 },
  { scoutingQuality: 50, observationCount: 1.5 },
]) {
  assert.throws(() =>
    evaluateAmateurProspect(
      scoutingUniverse,
      prospect.id,
      teamId,
      seed,
      invalid
    )
  );
}

pass("Invalid scouting resource inputs rejected");

assert.throws(() =>
  evaluateAmateurProspect(
    scoutingUniverse,
    "missing-prospect",
    teamId,
    seed
  )
);

assert.throws(() =>
  evaluateAmateurProspect(
    scoutingUniverse,
    prospect.id,
    -1,
    seed
  )
);

assert.throws(() =>
  evaluateAmateurProspect(
    scoutingUniverse,
    prospect.id,
    teamId,
    ""
  )
);

pass("Invalid scouting identifiers rejected");

assert.throws(() =>
  evaluateAmateurProspect(
    {
      ...scoutingUniverse,
      amateurDraft: {
        ...draft,
        status: "completed",
      },
    },
    prospect.id,
    teamId,
    seed
  )
);

pass("Scouting restricted to active draft phases");

const snapshot = structuredClone(scoutingUniverse);

for (const player of draft.prospects) {
  const evaluation = evaluateAmateurProspect(
    scoutingUniverse,
    player.id,
    teamId,
    seed
  );

  assert.ok(
    evaluation.currentTalentEstimate! >= 20 &&
    evaluation.potentialTalentEstimate! <= 80 &&
    evaluation.currentTalentEstimate! <=
      evaluation.potentialTalentEstimate!
  );
}

pass("All 900 amateur prospects successfully evaluated");

assert.deepEqual(scoutingUniverse, snapshot);
assert.deepEqual(universe, original);

pass("Scouting preserves original talent, ownership and finances");

console.log("Initial confidence:", report.confidence);
console.log("Advanced confidence:", advanced.confidence);
console.log("Initial rating error:", totalError(report).toFixed(2));
console.log("Advanced rating error:", totalError(advanced).toFixed(2));

console.log("ALL 16 AMATEUR SCOUTING CHECKS PASSED");
