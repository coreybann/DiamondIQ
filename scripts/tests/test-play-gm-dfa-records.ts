import { estimateUnknownPayrollReserve } from "../../src/lib/play-gm/estimateUnknownPayrollReserve";
import { evaluateAIBiddingFlexibility } from "../../src/lib/play-gm/evaluateAIBiddingFlexibility";
import { designatePlayerForAssignment } from "../../src/lib/play-gm/designatePlayerForAssignment";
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



const original = structuredClone(available);
original.currentDate = "2026-12-11";

const before = structuredClone(original);

const designated = designatePlayerForAssignment(
  original, 147, 100
);

assert.equal(designated.dfaRecords?.length, 1);
console.log("Automatic DFA record created: PASS");

const record = designated.dfaRecords![0];

assert.equal(record.playerId, 100);
assert.equal(record.teamId, 147);
console.log("Correct player and organization recorded: PASS");

assert.equal(record.designationDate, "2026-12-11");
console.log("Designation date recorded: PASS");

assert.equal(record.resolutionDeadline, "2026-12-18");
console.log("Seven-day resolution deadline recorded: PASS");

assert.equal(record.status, "pending");
console.log("Initial pending status assigned: PASS");

assert.equal(record.waiverStartDate, null);
assert.equal(record.waiverDeadline, null);
console.log("Initial waiver fields correctly initialized: PASS");

assert.equal(record.resolvedDate, null);
assert.equal(record.acquiringTeamId, null);
console.log("Initial resolution fields correctly initialized: PASS");

assert.equal(record.salaryMillionsAtDesignation, 8);
console.log("Salary obligation recorded: PASS");

assert.ok(record.id.length > 0);
console.log("Unique record identifier generated: PASS");

const second = designatePlayerForAssignment(
  designated, 147, 101
);

assert.equal(second.dfaRecords?.length, 2);
assert.deepEqual(second.dfaRecords![0], record);
assert.notEqual(second.dfaRecords![1].id, record.id);

console.log("Multiple designations preserve existing records: PASS");

const duplicate = structuredClone(original);
duplicate.dfaRecords = [record];

assert.throws(
  () => designatePlayerForAssignment(
    duplicate, 147, 100
  ),
  /unresolved DFA record/
);

console.log("Duplicate unresolved record rejected: PASS");

const historical = structuredClone(original);

historical.dfaRecords = [{
  ...record,
  id: "historical-dfa",
  designationDate: "2026-11-01",
  resolutionDeadline: "2026-11-08",
  status: "outrighted",
  resolvedDate: "2026-11-07",
}];

const historicalBefore = structuredClone(
  historical.dfaRecords
);

const redesignated = designatePlayerForAssignment(
  historical, 147, 100
);

assert.equal(redesignated.dfaRecords?.length, 2);
assert.deepEqual(
  redesignated.dfaRecords![0],
  historicalBefore[0]
);

console.log("Historical resolved records preserved: PASS");

const unknown = structuredClone(original);

const unknownPlayer = unknown.players.find(
  player => player.id === 100
)!;

unknownPlayer.salaryMillions = null;
unknownPlayer.salaryType = "unknown";

const unknownDesignation = designatePlayerForAssignment(
  unknown, 147, 100
);

assert.equal(
  unknownDesignation.dfaRecords![0]
    .salaryMillionsAtDesignation,
  null
);

console.log("Unknown salary recorded without fabrication: PASS");

assert.deepEqual(original, before);
assert.equal(designated.dfaRecords?.length, 1);

console.log("Original universes preserved: PASS");

console.log("\nDFA RECORDS");

console.table(second.dfaRecords);

console.log("\nDFA RECORD CREATION TESTS: PASS");
