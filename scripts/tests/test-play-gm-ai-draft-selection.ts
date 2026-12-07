import {
  rankAIDraftCandidates,
  executeAIDraftSelection,
} from "../../src/lib/play-gm/evaluateAIDraftSelection";

import {
  recordAmateurScouting,
} from "../../src/lib/play-gm/recordAmateurScouting";

import {
  getCurrentDraftPick,
  validateDraftSelection,
} from "../../src/lib/play-gm/validateDraftSelection";

import {
  initializeDraftOrder,
} from "../../src/lib/play-gm/initializeDraftOrder";

import {
  initializeDraftBonusPools,
} from "../../src/lib/play-gm/initializeDraftBonusPools";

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

const seed = "draft-selection-eligibility-test";

const calendar =
  createSimulatedDraftCalendar(universe.season);

const standings = universe.teams.map(
  (team, index) => ({
    teamId: team.id,
    wins: 50 + index * 2,
    losses: 112 - index * 2,
    madePostseason: index >= 18,
    lotteryRestricted: false,
  })
);

const prepared = initializeDraftBonusPools(
  initializeDraftOrder(
    generateAmateurDraftClass(
      synchronizeAmateurDraftCalendar(
        universe,
        calendar
      ),
      seed
    ),
    standings,
    seed
  )
);

const active = synchronizeAmateurDraftCalendar(
  {
    ...prepared,
    currentDate: calendar.draftStartDate,
  },
  calendar
);

const draft = active.amateurDraft!;
const pick = draft.picks[0];
const nextPick = draft.picks[1];
const prospect = draft.prospects[0];
const teamId = pick.selectingTeamId;


const snapshot = structuredClone(active);

const humanTeamId = universe.teams.find(
  team => team.id !== teamId
)!.id;

const rankings = rankAIDraftCandidates(
  active,
  teamId,
  seed
);

assert.equal(rankings.length, 900);

pass("AI evaluates complete available amateur draft class");

for (let index = 1; index < rankings.length; index++) {
  assert.ok(
    rankings[index - 1].score >=
    rankings[index].score
  );
}

pass("AI draft candidates ranked by evaluation score");

for (const candidate of rankings) {
  const report = candidate.scoutingReport;

  assert.equal(report.teamId, teamId);

  assert.equal(
    candidate.talentScore,
    report.potentialTalentEstimate! * 0.75 +
    report.currentTalentEstimate! * 0.25
  );

  assert.ok(
    candidate.organizationalNeed >= -3 &&
    candidate.organizationalNeed <= 3
  );

  assert.ok(candidate.uncertaintyPenalty >= 0);
}

pass("AI scores use scouting estimates and bounded positional needs");

assert.deepEqual(
  rankAIDraftCandidates(active, teamId, seed),
  rankings
);

pass("AI prospect rankings are reproducible");

const otherRankings = rankAIDraftCandidates(
  active,
  humanTeamId,
  seed
);

assert.notDeepEqual(
  otherRankings.map(item => item.prospectId),
  rankings.map(item => item.prospectId)
);

pass("Organizations maintain independent draft rankings");

const observed = recordAmateurScouting(
  active,
  prospect.id,
  teamId,
  seed,
  100
);

const observedCandidate = rankAIDraftCandidates(
  observed.universe,
  teamId,
  seed
).find(item => item.prospectId === prospect.id)!;

assert.deepEqual(
  observedCandidate.scoutingReport,
  observed.report
);

pass("AI prioritizes existing organization scouting reports");

const altered: GMUniverse = {
  ...observed.universe,
  amateurDraft: {
    ...observed.universe.amateurDraft!,
    prospects: draft.prospects.map(item =>
      item.id === prospect.id
        ? {
            ...item,
            currentTalent: 20,
            potentialTalent: 20,
          }
        : item
    ),
  },
};

const alteredCandidate = rankAIDraftCandidates(
  altered,
  teamId,
  seed
).find(item => item.prospectId === prospect.id)!;

assert.equal(
  alteredCandidate.score,
  observedCandidate.score
);

pass("Stored scouting evaluations prevent hidden talent leakage");

const unavailable: GMUniverse = {
  ...active,
  amateurDraft: {
    ...draft,
    prospects: draft.prospects.map(item =>
      item.id === prospect.id
        ? {
            ...item,
            status: "withdrawn",
          }
        : item
    ),
  },
};

assert.ok(
  !rankAIDraftCandidates(
    unavailable,
    teamId,
    seed
  ).some(item => item.prospectId === prospect.id)
);

pass("Unavailable prospects excluded from AI rankings");

const unknown: GMUniverse = {
  ...active,
  amateurDraft: {
    ...draft,
    prospects: draft.prospects.map(item =>
      item.id === prospect.id
        ? {
            ...item,
            currentTalent: null,
            potentialTalent: null,
          }
        : item
    ),
  },
};

assert.ok(
  !rankAIDraftCandidates(
    unknown,
    teamId,
    seed
  ).some(item => item.prospectId === prospect.id)
);

pass("Unknown talent does not produce fabricated rankings");

assert.throws(() =>
  executeAIDraftSelection(
    active,
    teamId,
    seed
  )
);

pass("AI cannot execute human-controlled draft selections");

const selected = executeAIDraftSelection(
  active,
  humanTeamId,
  seed
);

assert.equal(
  selected.prospect.id,
  rankings[0].prospectId
);

assert.equal(
  selected.pick.selectingTeamId,
  teamId
);

assert.equal(selected.signing.status, "pending");

pass("AI executes highest-ranked eligible prospect selection");

assert.equal(
  selected.nextPick?.id,
  nextPick.id
);

pass("AI selection advances draft clock");

assert.ok(
  !rankAIDraftCandidates(
    selected.universe,
    teamId,
    seed
  ).some(
    item => item.prospectId === selected.prospect.id
  )
);

pass("Drafted prospects removed from subsequent AI rankings");

assert.throws(() =>
  rankAIDraftCandidates(active, -1, seed)
);

assert.throws(() =>
  rankAIDraftCandidates(active, teamId, "")
);

assert.throws(() =>
  executeAIDraftSelection(active, -1, seed)
);

assert.throws(() =>
  executeAIDraftSelection(
    prepared,
    humanTeamId,
    seed
  )
);

pass("Invalid AI draft requests rejected");

assert.deepEqual(
  selected.universe.amateurDraft!.bonusPools,
  draft.bonusPools
);

assert.deepEqual(selected.universe.players, universe.players);
assert.deepEqual(selected.universe.teams, universe.teams);
assert.deepEqual(
  selected.universe.transactions,
  universe.transactions
);

assert.deepEqual(active, snapshot);
assert.deepEqual(universe, original);

pass("AI drafting preserves professional rosters, finances and original state");

console.log(
  "Available ranked prospects:",
  rankings.length
);

console.log(
  "AI selected:",
  selected.prospect.name
);

console.log(
  "Selection score:",
  selected.candidate.score.toFixed(2)
);

console.log("ALL 15 AI DRAFT SELECTION CHECKS PASSED");
