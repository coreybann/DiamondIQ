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


const before = structuredClone(universe);
const projectionsBefore = structuredClone(projections);

const available = evaluateAIRosterSpace(
  universe, 111, 147, 200, 3, projections
);

assert.equal(available.canAccommodateSigning, true);
assert.equal(available.requiresDFA, false);
assert.equal(available.approvedCandidate, null);

console.log("Available roster space requires no DFA: PASS");

const full = structuredClone(universe);

for (let i = 0; i < 32; i++) {
  const id = 1000 + i;

  full.players.push({
    ...base,
    id,
    name: `Protected Player ${i}`,
    age: 23,
    position: "RP",
    prospectProjectionScore: 90,
  });

  full.teams[0].playerIds.push(id);
}

const fullBefore = structuredClone(full);

const approved = evaluateAIRosterSpace(
  full, 111, 147, 200, 3, projections
);

assert.equal(approved.fortyManCount, 40);
assert.equal(approved.availableRosterSpots, 0);
assert.equal(approved.rosterSpaceRequired, 1);

console.log("Full 40-man roster correctly recognized: PASS");

assert.equal(approved.canAccommodateSigning, true);
assert.equal(approved.requiresDFA, true);

console.log("Suitable DFA plan approved: PASS");

assert.equal(approved.approvedCandidate?.playerId, 100);

console.log("Best eligible DFA candidate selected: PASS");

const human = evaluateAIRosterSpace(
  full, 147, 147, 200, 3, projections
);

assert.equal(human.canAccommodateSigning, false);
assert.equal(human.requiresDFA, false);
assert.equal(human.approvedCandidate, null);

console.log("Human-controlled organization protected: PASS");

const noCandidate = evaluateAIRosterSpace(
  full, 111, 147, 200, 3, new Map()
);

assert.equal(noCandidate.canAccommodateSigning, false);
assert.equal(noCandidate.approvedCandidate, null);

console.log("Missing suitable DFA candidates blocks signing: PASS");

const insufficientUpgrade = evaluateAIRosterSpace(
  full, 111, 147, 200, -1, projections
);

assert.equal(
  insufficientUpgrade.canAccommodateSigning,
  false
);

console.log("Insufficient performance upgrade blocks DFA: PASS");

const overCapacity = structuredClone(full);

overCapacity.players.push({
  ...base,
  id: 9999,
  name: "Additional Roster Player",
});

overCapacity.teams[0].playerIds.push(9999);

const excessive = evaluateAIRosterSpace(
  overCapacity, 111, 147, 200, 3, projections
);

assert.equal(excessive.fortyManCount, 41);
assert.equal(excessive.rosterSpaceRequired, 2);
assert.equal(excessive.canAccommodateSigning, false);

console.log("Multiple required roster moves handled safely: PASS");

assert.throws(
  () => evaluateAIRosterSpace(
    full, 999, 147, 200, 3, projections
  ),
  /Human-controlled organization not found/
);

console.log("Invalid human organization rejected: PASS");

assert.throws(
  () => evaluateAIRosterSpace(
    full, 111, 999, 200, 3, projections
  ),
  /Organization not found/
);

console.log("Invalid AI organization rejected: PASS");

assert.throws(
  () => evaluateAIRosterSpace(
    full, 111, 147, 108, 3, projections
  ),
  /not an eligible free agent/
);

console.log("Ineligible incoming player rejected: PASS");

assert.deepEqual(universe, before);
assert.deepEqual(full, fullBefore);
assert.deepEqual(projections, projectionsBefore);

console.log("Original universes and projections preserved: PASS");

console.log("\nAI ROSTER SPACE DECISIONS");

console.table([
  available,
  approved,
  human,
  noCandidate,
  insufficientUpgrade,
  excessive,
].map(result => ({
  fortyMan: result.fortyManCount,
  spotsAvailable: result.availableRosterSpots,
  approved: result.canAccommodateSigning,
  requiresDFA: result.requiresDFA,
  candidate: result.approvedCandidate?.playerName ?? "None",
  reason: result.reason,
})));

console.log("\nAI ROSTER SPACE TESTS: PASS");
