import assert from "node:assert/strict";
import { runAILeagueOfferRound } from "../../src/lib/play-gm/runAILeagueOfferRound";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
  schemaVersion: 1,
  initializedAt: "2026-11-30T00:00:00Z",
  startingDate: "2026-11-30",
  currentDate: "2026-11-30",
  season: 2027,
  transactions: [],
  contractOffers: [],
  teams: [{
    id: 147,
    name: "New York Yankees",
    abbreviation: "NYY",
    playerIds: [],
    payrollMillions: 290,
    payrollKnown: true,
    ownershipBudget: {
      season: 2027,
      modelVersion: 1,
      historicalBaselineMillions: 300,
      targetPayrollMillions: 303.15,
      flexiblePayrollMillions: 333.46,
      exceptionalPayrollMillions: 363.78,
    },
  }],
  players: [{
    id: 100,
    name: "Test Free Agent",
    age: 28,
    position: "SP",
    organizationId: null,
    rosterStatus: "free-agent",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Free Agent",
  }],
  freeAgentCandidates: [{
    playerId: 100,
    playerName: "Test Free Agent",
    availability: "available",
    evidence: [],
  }],
} as unknown as GMUniverse;

const before = structuredClone(universe);

const target = {
  playerId: 100,
  marketAnnualSalaryMillions: 20,
  marketYears: 3,
  fitScore: 90,
  projectedWar: 5,
  needScore: 95,
};


const league = structuredClone(universe);

const teamIds = [
  108, 109, 110, 111, 112, 113,
  114, 115, 116, 117, 118, 119,
  120, 121, 133, 134, 135, 136,
  137, 138, 139, 140, 141, 142,
  143, 144, 145, 146, 147, 158,
];

league.teams = teamIds.map(id => ({
  ...structuredClone(universe.teams[0]),
  id,
  playerIds: [],
}));

const humanTeamId = 147;

const targets = new Map(
  teamIds.map(id => [
    id,
    [{
      ...target,
      marketAnnualSalaryMillions: 5,
      marketYears: 1,
    }],
  ])
);

const snapshot = structuredClone(league);

const round = runAILeagueOfferRound(
  league, humanTeamId, targets
);

assert.equal(round.teamsProcessed, 29);
assert.equal(round.teamsSubmittingOffers, 29);
assert.equal(round.submittedCount, 29);
console.log("All 29 AI teams processed: PASS");

const offers = round.universe.contractOffers ?? [];

assert.equal(offers.length, 29);
assert.equal(
  new Set(offers.map(offer => offer.teamId)).size,
  29
);
assert.ok(offers.every(offer => offer.playerId === 100));
console.log("League-wide free-agent competition: PASS");

assert.ok(
  offers.every(offer => offer.teamId !== humanTeamId)
);
console.log("Human-controlled team protected: PASS");

const repeated = runAILeagueOfferRound(
  round.universe, humanTeamId, targets
);

assert.equal(repeated.submittedCount, 0);
assert.equal(repeated.skippedCount, 29);
assert.equal(repeated.universe.contractOffers?.length, 29);
console.log("Repeated round duplicate protection: PASS");

const empty = runAILeagueOfferRound(
  league, humanTeamId, new Map()
);

assert.equal(empty.teamsProcessed, 29);
assert.equal(empty.submittedCount, 0);
console.log("Empty target rankings handled: PASS");

const zero = runAILeagueOfferRound(
  league, humanTeamId, targets, 0
);

assert.equal(zero.submittedCount, 0);
console.log("League-wide offer limit enforced: PASS");

assert.throws(() =>
  runAILeagueOfferRound(league, 999, targets)
);
console.log("Invalid human team rejected: PASS");

assert.deepEqual(league, snapshot);
console.log("Original universe unchanged: PASS");

console.log("AI LEAGUE OFFER ROUND TESTS: PASS");
