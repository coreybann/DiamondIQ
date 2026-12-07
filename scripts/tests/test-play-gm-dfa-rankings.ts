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

const before = structuredClone(universe);
const projectionsBefore = structuredClone(projections);

const rankings = rankTeamDFACandidates(
  universe,
  147,
  projections
);

assert.equal(rankings.fortyManCount, 8);
assert.equal(rankings.evaluatedCount, 8);
console.log("Eligible organizational roster evaluated: PASS");

assert.equal(rankings.candidateCount, 2);
assert.equal(rankings.protectedCount, 6);
console.log("Eligible and protected players separated: PASS");

assert.equal(rankings.preferredCandidate?.playerId, 100);
console.log("Declining veteran ranked first: PASS");

assert.deepEqual(
  rankings.candidates.map(player => player.playerId),
  [100, 101]
);
console.log("DFA candidates ranked correctly: PASS");

function protectedPlayer(playerId: number) {
  const player = rankings.protectedPlayers.find(
    player => player.playerId === playerId
  );

  assert.ok(player);
  return player;
}

assert.ok(
  protectedPlayer(102).protectionReasons.includes(
    "Valuable projected MLB contributor."
  )
);
console.log("Established MLB contributor protected: PASS");

assert.ok(
  protectedPlayer(103).protectionReasons.includes(
    "High-value prospect."
  )
);
console.log("High-value prospect protected: PASS");

assert.ok(
  protectedPlayer(104).protectionReasons.includes(
    "Young player with development potential."
  )
);
console.log("Young player protected: PASS");

assert.ok(
  protectedPlayer(105).protectionReasons.includes(
    "Missing performance projection."
  )
);
console.log("Missing projection protected: PASS");

assert.ok(
  protectedPlayer(106).protectionReasons.includes(
    "Player currently injured."
  )
);
console.log("Injured player protected: PASS");

assert.ok(
  protectedPlayer(110).protectionReasons.includes(
    "Unknown player age."
  )
);
console.log("Unknown age protected: PASS");

for (const playerId of [107, 108, 109]) {
  assert.ok(
    !rankings.rankedPlayers.some(
      player => player.playerId === playerId
    )
  );
}

console.log("Ineligible roster players excluded: PASS");

assert.throws(
  () => rankTeamDFACandidates(universe, 999, projections),
  /Organization not found/
);
console.log("Invalid organization rejected: PASS");

const emptyRankings = rankTeamDFACandidates(
  universe,
  147,
  new Map()
);

assert.equal(emptyRankings.candidateCount, 0);
assert.equal(emptyRankings.preferredCandidate, null);
console.log("No eligible candidates handled safely: PASS");

assert.deepEqual(universe, before);
assert.deepEqual(projections, projectionsBefore);
console.log("Original universe and projections preserved: PASS");

console.log("\nORGANIZATIONAL DFA RANKINGS");

console.table(
  rankings.rankedPlayers.map(player => ({
    player: player.playerName,
    age: player.age,
    projectedWAR: player.projectedWar,
    expendability: player.expendabilityScore,
    protected: player.protected,
    reason: player.protectionReasons.join(" "),
  }))
);

console.log("\nORGANIZATIONAL DFA RANKING TESTS: PASS");
