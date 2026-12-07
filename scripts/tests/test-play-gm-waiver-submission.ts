import { submitWaiverClaim } from "../../src/lib/play-gm/submitWaiverClaim";
import { validateWaiverClaim } from "../../src/lib/play-gm/validateWaiverClaim";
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

if (!original.teams.some(team => team.id === 119)) {
  original.teams.push({
    ...structuredClone(original.teams[0]),
    id: 119,
    name: "Los Angeles Dodgers",
    abbreviation: "LAD",
    playerIds: [],
    payrollMillions: 0,
    payrollKnown: true,
  });
}


const designated = designatePlayerForAssignment(
  original, 147, 100
);

const recordId = designated.dfaRecords![0].id;

const waived = placeDFAPlayerOnWaivers(
  {
    ...designated,
    currentDate: "2026-12-12",
  },
  147,
  recordId
);

const before = structuredClone(waived);

const first = submitWaiverClaim(
  waived, recordId, 111
);

assert.equal(first.universe.waiverClaims?.length, 1);

console.log("Eligible waiver claim submitted: PASS");

assert.equal(first.claim.dfaRecordId, recordId);
assert.equal(first.claim.playerId, 100);

console.log("Correct DFA record and player linked: PASS");

assert.equal(first.claim.originatingTeamId, 147);
assert.equal(first.claim.claimingTeamId, 111);

console.log("Correct organizations recorded: PASS");

assert.equal(first.claim.submittedDate, "2026-12-12");

console.log("Claim submission date recorded: PASS");

assert.equal(first.claim.status, "pending");
assert.equal(first.claim.resolvedDate, null);
assert.equal(first.claim.resolutionReason, null);

console.log("Initial claim status correctly assigned: PASS");

assert.ok(first.claim.id.length > 0);

console.log("Unique claim identifier generated: PASS");

const competingTeam = first.universe.teams.find(
  team =>
    team.id !== 147 &&
    team.id !== 111 &&
    validateWaiverClaim(
      first.universe,
      recordId,
      team.id
    ).eligible
);

assert.ok(competingTeam);

const second = submitWaiverClaim(
  {
    ...first.universe,
    currentDate: "2026-12-13",
  },
  recordId,
  competingTeam.id
);

assert.equal(second.universe.waiverClaims?.length, 2);
assert.notEqual(second.claim.id, first.claim.id);
assert.equal(second.claim.playerId, first.claim.playerId);

console.log("Competing organization claim accepted: PASS");

assert.deepEqual(
  second.universe.waiverClaims![0],
  first.claim
);

console.log("Existing claim preserved: PASS");

assert.throws(
  () => submitWaiverClaim(
    first.universe, recordId, 111
  ),
  /already has a pending waiver claim/
);

console.log("Duplicate pending claim rejected: PASS");

assert.throws(
  () => submitWaiverClaim(
    waived, recordId, 147
  ),
  /cannot claim their own/
);

console.log("Own organization claim rejected: PASS");

assert.throws(
  () => submitWaiverClaim(
    {
      ...waived,
      currentDate: "2026-12-15",
    },
    recordId,
    111
  ),
  /window is not open/
);

console.log("Closed waiver window submission rejected: PASS");

const historical = structuredClone(first.universe);

historical.waiverClaims![0].status = "withdrawn";
historical.waiverClaims![0].resolvedDate = "2026-12-12";
historical.waiverClaims![0].resolutionReason =
  "Organization withdrew claim.";

const historicalBefore = structuredClone(
  historical.waiverClaims![0]
);

const resubmitted = submitWaiverClaim(
  historical, recordId, 111
);

assert.equal(
  resubmitted.universe.waiverClaims?.length,
  2
);

assert.deepEqual(
  resubmitted.universe.waiverClaims![0],
  historicalBefore
);

assert.notEqual(
  resubmitted.claim.id,
  historicalBefore.id
);

console.log("Historical withdrawn claim preserved: PASS");

assert.deepEqual(second.universe.players, waived.players);
assert.deepEqual(second.universe.teams, waived.teams);

console.log("Roster ownership and payroll unchanged: PASS");

assert.deepEqual(
  second.universe.transactions,
  waived.transactions
);

console.log("No premature acquisition transaction created: PASS");

assert.deepEqual(
  second.universe.dfaRecords,
  waived.dfaRecords
);

console.log("Original DFA records preserved: PASS");

assert.deepEqual(waived, before);
assert.equal(first.universe.waiverClaims?.length, 1);

console.log("Original universes preserved: PASS");

console.log("\nCOMPETING WAIVER CLAIMS");

console.table(second.universe.waiverClaims);

console.log("\nWAIVER CLAIM SUBMISSION TESTS: PASS");
