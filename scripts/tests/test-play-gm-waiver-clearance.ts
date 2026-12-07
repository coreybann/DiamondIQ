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


import { validateWaiverClaimAward } from "../../src/lib/play-gm/validateWaiverClaimAward";

const submittedAward = submitWaiverClaim(waived, waived.dfaRecords![0].id, 111);

const pending = submittedAward.universe;
const awardClaimId = submittedAward.claim.id;


import { awardWaiverClaim } from "../../src/lib/play-gm/awardWaiverClaim";

const openingDate = "2027-03-25";

const ready = structuredClone(pending);
ready.currentDate = ready.dfaRecords![0].waiverDeadline!;

const claim = ready.waiverClaims!.find(
  entry => entry.id === awardClaimId
)!;

const playerId = claim.playerId;
const originId = claim.originatingTeamId;
const receiverId = claim.claimingTeamId;

const originalPlayer = ready.players.find(
  player => player.id === playerId
)!;

const originalTeam = ready.teams.find(
  team => team.id === originId
)!;

const receivingTeam = ready.teams.find(
  team => team.id === receiverId
)!;

const salary = originalPlayer.salaryMillions ?? 0;
const before = structuredClone(ready);


import { clearPlayerWaivers } from "../../src/lib/play-gm/clearPlayerWaivers";
import { evaluateDFAStatus } from "../../src/lib/play-gm/evaluateDFAStatus";
import { evaluateWaiverWindow } from "../../src/lib/play-gm/evaluateWaiverWindow";

const clear = clearPlayerWaivers;

const unclaimed = structuredClone(ready);
unclaimed.waiverClaims = [];

const beforeClearance = structuredClone(unclaimed);
const originalRecord = unclaimed.dfaRecords!.find(
  entry => entry.id === claim.dfaRecordId
)!;

const cleared = clear(unclaimed, originalRecord.id);

const clearedRecord = cleared.dfaRecords!.find(
  entry => entry.id === originalRecord.id
)!;

assert.equal(clearedRecord.status, "cleared-waivers");

console.log("Unclaimed player clears waivers: PASS");

assert.deepEqual(cleared.players, unclaimed.players);

console.log("Player ownership and roster status preserved: PASS");

assert.deepEqual(cleared.teams, unclaimed.teams);

console.log("Organization membership and payroll preserved: PASS");

assert.equal(
  clearedRecord.resolutionDeadline,
  originalRecord.resolutionDeadline
);

console.log("Original DFA deadline preserved: PASS");

assert.equal(clearedRecord.resolvedDate, null);
assert.equal(clearedRecord.acquiringTeamId, null);

console.log("Final disposition remains pending: PASS");

assert.equal(
  evaluateDFAStatus(
    clearedRecord, cleared.currentDate
  ).unresolved,
  true
);

console.log("Cleared player remains subject to DFA monitoring: PASS");

const window = evaluateWaiverWindow(
  clearedRecord, cleared.currentDate
);

assert.equal(window.canSubmitClaim, false);
assert.equal(window.readyForResolution, false);

console.log("Additional claims and duplicate resolution prevented: PASS");

assert.equal(
  cleared.transactions.length,
  unclaimed.transactions.length + 1
);

const clearanceTransaction = cleared.transactions.at(-1)!;

assert.equal(clearanceTransaction.type, "roster-move");
assert.deepEqual(clearanceTransaction.playerIds, [playerId]);
assert.deepEqual(clearanceTransaction.teamIds, [originId]);
assert.equal(clearanceTransaction.date, cleared.currentDate);

console.log("Waiver clearance transaction recorded: PASS");

assert.throws(
  () => clear(cleared, originalRecord.id),
  /not currently on waivers/
);

console.log("Duplicate clearance rejected: PASS");

const prematureClearance = structuredClone(unclaimed);
prematureClearance.currentDate =
  originalRecord.waiverStartDate!;

assert.throws(
  () => clear(prematureClearance, originalRecord.id),
  /window has not closed/
);

console.log("Premature clearance rejected: PASS");

assert.throws(
  () => clear(ready, originalRecord.id),
  /Pending waiver claims/
);

console.log("Pending claims block clearance: PASS");

const previouslyAwarded = structuredClone(ready);
previouslyAwarded.waiverClaims![0].status = "awarded";

assert.throws(
  () => clear(previouslyAwarded, originalRecord.id),
  /already has an awarded waiver claim/
);

console.log("Awarded claims block clearance: PASS");

assert.throws(
  () => clear(unclaimed, "missing-record"),
  /Missing or duplicate DFA record/
);

console.log("Unknown DFA record rejected: PASS");

const inconsistentPlayer = structuredClone(unclaimed);

inconsistentPlayer.players.find(
  player => player.id === playerId
)!.onFortyMan = true;

assert.throws(
  () => clear(inconsistentPlayer, originalRecord.id),
  /Inconsistent DFA roster status/
);

console.log("Invalid player roster status rejected: PASS");

assert.deepEqual(unclaimed, beforeClearance);

console.log("Original universe preserved: PASS");

console.log("WAIVER CLEARANCE TRANSACTION TESTS: PASS");
