import { executeAISigningWithRosterSpace } from "../../src/lib/play-gm/executeAISigningWithRosterSpace";
import { submitContractOffer } from "../../src/lib/play-gm/submitContractOffer";
import { evaluateAIRosterSpace } from "../../src/lib/play-gm/evaluateAIRosterSpace";
import { rankDFACandidatesForSigning } from "../../src/lib/play-gm/rankDFACandidatesForSigning";
import assert from "node:assert/strict";
import { rankTeamDFACandidates } from "../../src/lib/play-gm/rankTeamDFACandidates";
import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";
import type { PlayerWarProjection } from "../../src/lib/play-gm/loadPlayerWarProjections";

const base: GMPlayer = {
  id: 100,
  name: "Declining Veteran",
  age: 36,
  position: "RP",
  bats: "R",
  throws: "R",
  organizationId: 147,
  rosterStatus: "40-man",
  onFortyMan: true,
  onActiveRoster: false,
  salaryMillions: 8,
  salaryType: "listed",
  contractStatus: "Under contract",
  prospectProjectionScore: null,
  prospectDevelopmentScore: null,
};

const players: GMPlayer[] = [
  base,
  {
    ...base,
    id: 101,
    name: "Replacement Player",
    age: 29,
    salaryMillions: 1,
  },
  {
    ...base,
    id: 102,
    name: "Established Star",
    age: 29,
    salaryMillions: 25,
  },
  {
    ...base,
    id: 103,
    name: "Top Prospect",
    age: 25,
    prospectProjectionScore: 95,
  },
  {
    ...base,
    id: 104,
    name: "Young Player",
    age: 23,
  },
  {
    ...base,
    id: 105,
    name: "Missing Projection",
  },
  {
    ...base,
    id: 106,
    name: "Injured Player",
    rosterStatus: "injured",
  },
  {
    ...base,
    id: 107,
    name: "Minor League Player",
    rosterStatus: "minor-league",
    onFortyMan: false,
  },
  {
    ...base,
    id: 108,
    name: "Other Organization Player",
    organizationId: 111,
  },
  {
    ...base,
    id: 109,
    name: "Already Designated",
    rosterStatus: "designated-for-assignment",
    onFortyMan: false,
  },
  {
    ...base,
    id: 110,
    name: "Unknown Age",
    age: null,
  },
];

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-29T00:00:00.000Z",
  currentDate: "2026-12-01",
  season: 2027,
  teams: [
    {
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: players
        .filter(player => player.organizationId === 147)
        .map(player => player.id),
      payrollMillions: 250,
      payrollKnown: true,
    },
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [108],
      payrollMillions: 200,
      payrollKnown: true,
    },
  ],
  players,
  transactions: [],
};

const projections = new Map<number, PlayerWarProjection>();

for (const player of players) {
  if (player.id === 105) continue;

  projections.set(player.id, {
    playerId: player.id,
    projectedWar:
      player.id === 102 ? 5 :
      player.id === 100 ? -0.5 : 0,
    season: 2027,
  });
}


const incoming: GMPlayer = {
  ...base,
  id: 200,
  name: "Incoming Free Agent",
  age: 28,
  organizationId: null,
  rosterStatus: "free-agent",
  onFortyMan: false,
  onActiveRoster: false,
  salaryMillions: null,
  salaryType: "unknown",
  contractStatus: "Free agent",
};

universe.players.push(incoming);

universe.freeAgentCandidates = [
  {
    playerId: 200,
    name: incoming.name,
    formerTeam: "BOS",
    reportedSigningTeam: null,
    availability: "available",
    evidence: [],
  },
];



universe.teams[0].payrollMillions = 100;

universe.teams[0].ownershipBudget = {
  season: 2027,
  modelVersion: 1,
  historicalBaselineMillions: 250,
  targetPayrollMillions: 300,
  flexiblePayrollMillions: 330,
  exceptionalPayrollMillions: 360,
};

const submitted = submitContractOffer(
  universe, 200, 147, 3, 20
);

const available = submitted.universe;
const offerId = submitted.offer.id;

const input = {
  projectedWar: 3,
  needScore: 90,
};

const availableBefore = structuredClone(available);

const direct = executeAISigningWithRosterSpace(
  available, 111, offerId, input, projections
);

assert.equal(direct.signed, true);
assert.equal(direct.designatedPlayerId, null);
assert.equal(direct.universe.transactions.length, 1);

console.log("Signing with available roster space requires no DFA: PASS");

const full = structuredClone(available);

for (let i = 0; i < 32; i++) {
  const id = 1000 + i;

  full.players.push({
    ...base,
    id,
    name: `Protected Player ${i}`,
    age: 23,
    prospectProjectionScore: 90,
  });

  full.teams[0].playerIds.push(id);
}

const fullBefore = structuredClone(full);
const projectionsBefore = structuredClone(projections);

const combined = executeAISigningWithRosterSpace(
  full, 111, offerId, input, projections
);

assert.equal(combined.signed, true);
assert.equal(combined.designatedPlayerId, 100);

console.log("Full roster signing completes with suitable DFA: PASS");

const outgoing = combined.universe.players.find(
  player => player.id === 100
)!;

const signed = combined.universe.players.find(
  player => player.id === 200
)!;

assert.equal(
  outgoing.rosterStatus,
  "designated-for-assignment"
);
assert.equal(outgoing.onFortyMan, false);
assert.equal(outgoing.organizationId, 147);

console.log("Outgoing player correctly designated: PASS");

assert.equal(signed.organizationId, 147);
assert.equal(signed.onFortyMan, true);
assert.equal(signed.salaryMillions, 20);

console.log("Incoming free agent correctly signed: PASS");

assert.equal(
  combined.universe.players.filter(
    player =>
      player.organizationId === 147 &&
      player.onFortyMan
  ).length,
  40
);

console.log("Combined transaction preserves 40-man limit: PASS");

assert.equal(outgoing.salaryMillions, 8);
assert.equal(
  combined.universe.teams[0].payrollMillions,
  120
);

console.log("Outgoing salary retained and incoming salary added: PASS");

assert.equal(combined.universe.transactions.length, 2);
assert.equal(
  combined.universe.transactions[0].type,
  "roster-move"
);
assert.equal(
  combined.universe.transactions[1].type,
  "signing"
);

console.log("Both transactions recorded in correct order: PASS");

assert.equal(
  combined.universe.contractOffers!.find(
    offer => offer.id === offerId
  )!.status,
  "accepted"
);

console.log("Completed contract offer marked accepted: PASS");

const expensive = structuredClone(full);

expensive.teams[0].payrollMillions = 400;

const expensiveBefore = structuredClone(expensive);

const denied = executeAISigningWithRosterSpace(
  expensive,
  111,
  offerId,
  { projectedWar: 3, needScore: 0 },
  projections
);

assert.equal(denied.signed, false);
assert.equal(denied.designatedPlayerId, null);
assert.equal(denied.rosterSpace?.requiresDFA, true);
assert.equal(denied.eligibility.canSign, false);
assert.equal(denied.universe, expensive);
assert.deepEqual(expensive, expensiveBefore);

console.log("Financial rejection prevents both transactions: PASS");

const noCandidate = executeAISigningWithRosterSpace(
  full, 111, offerId, input, new Map()
);

assert.equal(noCandidate.signed, false);
assert.equal(noCandidate.designatedPlayerId, null);
assert.equal(noCandidate.universe, full);

console.log("No suitable DFA candidate prevents signing: PASS");

const human = executeAISigningWithRosterSpace(
  full, 147, offerId, input, projections
);

assert.equal(human.signed, false);
assert.equal(human.designatedPlayerId, null);
assert.equal(human.universe, full);

console.log("Human-controlled organization protected: PASS");

assert.deepEqual(available, availableBefore);
assert.deepEqual(full, fullBefore);
assert.deepEqual(projections, projectionsBefore);

console.log("Original universes and projections preserved: PASS");

console.log("\nATOMIC DFA AND SIGNING RESULTS");

console.table([
  { scenario: "Available roster space", result: direct },
  { scenario: "Full roster", result: combined },
  { scenario: "Financial rejection", result: denied },
  { scenario: "No suitable candidate", result: noCandidate },
  { scenario: "Human organization", result: human },
].map(({ scenario, result }) => ({
  scenario,
  signed: result.signed,
  designatedPlayer: result.designatedPlayerId,
  reason: result.reason,
})));

console.log("\nATOMIC DFA AND SIGNING TESTS: PASS");
