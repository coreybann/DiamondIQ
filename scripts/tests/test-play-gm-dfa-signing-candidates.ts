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

const rankings = rankDFACandidatesForSigning(
  universe,
  147,
  200,
  3,
  projections
);

assert.equal(rankings.eligibleCount, 2);
console.log("Eligible DFA candidates identified: PASS");

assert.equal(rankings.preferredCandidate?.playerId, 100);
console.log("Most expendable eligible player selected: PASS");

assert.equal(
  rankings.preferredCandidate?.projectedWarUpgrade,
  3.5
);
console.log("Projected performance upgrade calculated: PASS");

assert.equal(rankings.protectedCount, 6);
console.log("Existing player protections preserved: PASS");

assert.equal(rankings.rosterSpaceRequired, 0);
console.log("Available roster capacity recognized: PASS");

const marginalUpgrade = rankDFACandidatesForSigning(
  universe,
  147,
  200,
  0.25,
  projections
);

assert.equal(marginalUpgrade.eligibleCount, 1);
assert.equal(
  marginalUpgrade.preferredCandidate?.playerId,
  100
);
console.log("Insufficient individual upgrades rejected: PASS");

const noUpgrade = rankDFACandidatesForSigning(
  universe,
  147,
  200,
  -1,
  projections
);

assert.equal(noUpgrade.eligibleCount, 0);
assert.equal(noUpgrade.preferredCandidate, null);
console.log("No meaningful upgrade prevents DFA selection: PASS");

const depthUniverse = structuredClone(universe);

depthUniverse.players.find(
  player => player.id === 200
)!.position = "1B";

const depthRankings = rankDFACandidatesForSigning(
  depthUniverse,
  147,
  200,
  3,
  projections
);

assert.equal(depthRankings.eligibleCount, 0);
assert.equal(depthRankings.rejectedCount, 2);

assert.ok(
  depthRankings.rejectedCandidates.every(
    candidate => !candidate.depth.canRemovePlayer
  )
);
console.log("Positional depth restrictions enforced: PASS");

assert.throws(
  () => rankDFACandidatesForSigning(
    universe, 147, 200, NaN, projections
  ),
  /Invalid incoming player projection/
);
console.log("Invalid incoming projection rejected: PASS");

assert.throws(
  () => rankDFACandidatesForSigning(
    universe, 147, 999, 3, projections
  ),
  /Incoming player not found/
);
console.log("Missing incoming player rejected: PASS");

assert.throws(
  () => rankDFACandidatesForSigning(
    universe, 147, 108, 3, projections
  ),
  /not an eligible free agent/
);
console.log("Contracted incoming player rejected: PASS");

assert.deepEqual(universe, before);
assert.deepEqual(projections, projectionsBefore);
console.log("Original universe and projections preserved: PASS");

console.log("\nDFA SIGNING CANDIDATES");

console.table(
  rankings.eligibleCandidates.map(candidate => ({
    player: candidate.playerName,
    position: candidate.position,
    projectedWAR: candidate.projectedWar,
    incomingWAR: rankings.incomingProjectedWar,
    upgrade: candidate.projectedWarUpgrade,
    expendability: candidate.expendabilityScore,
    depthProtected: !candidate.depth.canRemovePlayer,
  }))
);

console.log("\nDFA SIGNING CANDIDATE TESTS: PASS");
