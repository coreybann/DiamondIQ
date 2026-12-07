import { placeDFAPlayerOnWaivers } from "../../src/lib/play-gm/placeDFAPlayerOnWaivers";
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

const designated = designatePlayerForAssignment(
  original, 147, 100
);

const pending = {
  ...designated,
  currentDate: "2026-12-12",
};

const recordId = pending.dfaRecords![0].id;
const before = structuredClone(pending);

const waived = placeDFAPlayerOnWaivers(
  pending, 147, recordId
);

const record = waived.dfaRecords![0];

assert.equal(record.status, "on-waivers");

console.log("Pending designation transitioned to waivers: PASS");

assert.equal(record.waiverStartDate, "2026-12-12");

console.log("Waiver start date recorded: PASS");

assert.equal(record.waiverDeadline, "2026-12-15");

console.log("Waiver claim deadline recorded: PASS");

assert.equal(record.resolutionDeadline, "2026-12-18");

console.log("Original DFA deadline preserved: PASS");

assert.deepEqual(waived.players, pending.players);
assert.deepEqual(waived.teams, pending.teams);

console.log("Roster ownership and payroll preserved: PASS");

assert.equal(record.salaryMillionsAtDesignation, 8);

console.log("Salary obligation preserved: PASS");

assert.equal(
  waived.transactions.length,
  pending.transactions.length + 1
);

const transaction = waived.transactions.at(-1)!;

assert.equal(transaction.type, "roster-move");
assert.deepEqual(transaction.teamIds, [147]);
assert.deepEqual(transaction.playerIds, [100]);
assert.equal(transaction.date, "2026-12-12");
assert.match(transaction.description, /outright waivers/);

console.log("Waiver transaction correctly recorded: PASS");

assert.throws(
  () => placeDFAPlayerOnWaivers(
    waived, 147, recordId
  ),
  /Only pending DFA records/
);

console.log("Duplicate waiver placement rejected: PASS");

assert.throws(
  () => placeDFAPlayerOnWaivers(
    pending, 111, recordId
  ),
  /belongs to another organization/
);

console.log("Unauthorized organization rejected: PASS");

assert.throws(
  () => placeDFAPlayerOnWaivers(
    pending, 147, "missing-record"
  ),
  /DFA record not found/
);

console.log("Missing DFA record rejected: PASS");

const latestAllowed = placeDFAPlayerOnWaivers(
  {
    ...pending,
    currentDate: "2026-12-16",
  },
  147,
  recordId
);

assert.equal(
  latestAllowed.dfaRecords![0].waiverDeadline,
  "2026-12-18"
);

console.log("Latest valid waiver placement accepted: PASS");

assert.throws(
  () => placeDFAPlayerOnWaivers(
    {
      ...pending,
      currentDate: "2026-12-17",
    },
    147,
    recordId
  ),
  /Insufficient time/
);

console.log("Insufficient waiver window rejected: PASS");

assert.throws(
  () => placeDFAPlayerOnWaivers(
    {
      ...pending,
      currentDate: "2026-12-18",
    },
    147,
    recordId
  ),
  /resolution deadline has been reached/
);

console.log("Deadline-day waiver placement rejected: PASS");

assert.throws(
  () => placeDFAPlayerOnWaivers(
    {
      ...pending,
      currentDate: "2026-12-19",
    },
    147,
    recordId
  ),
  /resolution deadline has been reached/
);

console.log("Overdue waiver placement rejected: PASS");

const invalidRoster = structuredClone(pending);

invalidRoster.players.find(
  player => player.id === 100
)!.onFortyMan = true;

assert.throws(
  () => placeDFAPlayerOnWaivers(
    invalidRoster, 147, recordId
  ),
  /Invalid DFA roster status/
);

console.log("Invalid roster status rejected: PASS");

const duplicate = structuredClone(pending);

duplicate.dfaRecords!.push({
  ...duplicate.dfaRecords![0],
  id: "duplicate-dfa",
});

assert.throws(
  () => placeDFAPlayerOnWaivers(
    duplicate, 147, recordId
  ),
  /Duplicate unresolved DFA records/
);

console.log("Duplicate unresolved records rejected: PASS");

const invalidRecord = structuredClone(pending);

invalidRecord.dfaRecords![0].waiverStartDate =
  "2026-12-11";

assert.throws(
  () => placeDFAPlayerOnWaivers(
    invalidRecord, 147, recordId
  ),
  /Invalid pending DFA record/
);

console.log("Inconsistent pending record rejected: PASS");

assert.deepEqual(pending, before);

console.log("Original universe preserved: PASS");

console.log("\nWAIVER PLACEMENT RESULT");

console.table(waived.dfaRecords);

console.log("\nWAIVER PLACEMENT TESTS: PASS");
