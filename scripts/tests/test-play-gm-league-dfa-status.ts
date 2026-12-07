import { evaluateLeagueDFAStatus } from "../../src/lib/play-gm/evaluateLeagueDFAStatus";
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

const empty = evaluateLeagueDFAStatus(original, 111);

assert.equal(empty.totalRecordCount, 0);
assert.equal(empty.unresolvedCount, 0);

console.log("Legacy universe without DFA records supported: PASS");

const first = designatePlayerForAssignment(
  original, 147, 100
);

const second = designatePlayerForAssignment(
  {
    ...first,
    currentDate: "2026-12-14",
  },
  147,
  101
);

const monitored = {
  ...second,
  currentDate: "2026-12-19",
};

const before = structuredClone(monitored);

const evaluation = evaluateLeagueDFAStatus(
  monitored, 111
);

assert.equal(evaluation.totalRecordCount, 2);
assert.equal(evaluation.unresolvedCount, 2);

console.log("Multiple unresolved designations recognized: PASS");

assert.equal(evaluation.unresolved[0].playerId, 100);
assert.equal(evaluation.unresolved[1].playerId, 101);

console.log("Designations prioritized by deadline: PASS");

assert.equal(evaluation.overdueCount, 1);
assert.equal(evaluation.overdue[0].playerId, 100);

console.log("Overdue designation correctly identified: PASS");

assert.equal(evaluation.urgentCount, 1);
assert.equal(evaluation.urgent[0].playerId, 101);

console.log("Approaching deadline correctly identified: PASS");

assert.equal(evaluation.immediateActionCount, 1);
assert.equal(evaluation.aiActionRequired.length, 1);

console.log("Immediate AI action correctly identified: PASS");

assert.equal(evaluation.aiDesignationCount, 2);
assert.equal(evaluation.humanDesignationCount, 0);

console.log("AI designations correctly categorized: PASS");

const human = evaluateLeagueDFAStatus(
  monitored, 147
);

assert.equal(human.humanDesignationCount, 2);
assert.equal(human.aiDesignationCount, 0);
assert.equal(human.aiActionRequired.length, 0);
assert.equal(human.humanActionRequired.length, 1);

console.log("Human-controlled designations protected: PASS");

const historical = structuredClone(monitored);

historical.dfaRecords![0].status = "outrighted";
historical.dfaRecords![0].resolvedDate = "2026-12-17";

historical.players.find(
  player => player.id === 100
)!.rosterStatus = "minor-league";

const history = evaluateLeagueDFAStatus(
  historical, 111
);

assert.equal(history.resolvedCount, 1);
assert.equal(history.unresolvedCount, 1);
assert.equal(history.overdueCount, 0);

console.log("Resolved historical records excluded from action queue: PASS");

const duplicateId = structuredClone(monitored);

duplicateId.dfaRecords!.push({
  ...duplicateId.dfaRecords![0],
});

assert.throws(
  () => evaluateLeagueDFAStatus(duplicateId, 111),
  /Duplicate DFA record identifier/
);

console.log("Duplicate record identifiers rejected: PASS");

const duplicatePlayer = structuredClone(monitored);

duplicatePlayer.dfaRecords!.push({
  ...duplicatePlayer.dfaRecords![0],
  id: "duplicate-player-record",
});

assert.throws(
  () => evaluateLeagueDFAStatus(duplicatePlayer, 111),
  /Duplicate unresolved player designation/
);

console.log("Duplicate unresolved designations rejected: PASS");

const invalidOwnership = structuredClone(monitored);

invalidOwnership.dfaRecords![0].teamId = 999;

assert.throws(
  () => evaluateLeagueDFAStatus(invalidOwnership, 111),
  /Invalid DFA record ownership/
);

console.log("Invalid record ownership rejected: PASS");

const invalidRoster = structuredClone(monitored);

invalidRoster.players.find(
  player => player.id === 100
)!.onFortyMan = true;

assert.throws(
  () => evaluateLeagueDFAStatus(invalidRoster, 111),
  /Unresolved DFA roster inconsistency/
);

console.log("Inconsistent roster status rejected: PASS");

assert.throws(
  () => evaluateLeagueDFAStatus(monitored, 999),
  /Human-controlled organization not found/
);

console.log("Invalid human organization rejected: PASS");

assert.deepEqual(monitored, before);

console.log("Original universe preserved: PASS");

console.log("\nLEAGUE DFA MONITORING");

console.table(
  evaluation.unresolved.map(entry => ({
    player: entry.playerName,
    team: entry.teamAbbreviation,
    deadline: entry.resolutionDeadline,
    daysRemaining: entry.daysRemaining,
    urgency: entry.urgency,
    humanControlled: entry.humanControlled,
    immediateAction: entry.requiresImmediateAction,
  }))
);

console.log("\nLEAGUE DFA MONITORING TESTS: PASS");
