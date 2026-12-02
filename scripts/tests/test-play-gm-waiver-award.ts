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

const championshipSeasonStartDates = [
  "2026-03-25",
  openingDate,
] as const;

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

const awarded = awardWaiverClaim(
  ready, awardClaimId, openingDate, championshipSeasonStartDates
);

const transferred = awarded.players.find(
  player => player.id === playerId
)!;

assert.equal(transferred.organizationId, receiverId);

console.log("Player ownership transferred: PASS");

assert.equal(transferred.rosterStatus, "40-man");
assert.equal(transferred.onFortyMan, true);
assert.equal(transferred.onActiveRoster, false);

console.log("Receiving roster status correct: PASS");

const updatedOrigin = awarded.teams.find(
  team => team.id === originId
)!;

const updatedReceiver = awarded.teams.find(
  team => team.id === receiverId
)!;

assert.equal(
  updatedOrigin.playerIds.includes(playerId),
  false
);

console.log("Player removed from originating organization: PASS");

assert.equal(
  updatedReceiver.playerIds.filter(id => id === playerId).length,
  1
);

console.log("Player added to receiving organization exactly once: PASS");

assert.ok(
  Math.abs(
    updatedOrigin.payrollMillions -
    (originalTeam.payrollMillions - salary)
  ) < 0.000001
);

console.log("Originating payroll reduced correctly: PASS");

assert.ok(
  Math.abs(
    updatedReceiver.payrollMillions -
    (receivingTeam.payrollMillions + salary)
  ) < 0.000001
);

console.log("Receiving payroll increased correctly: PASS");

assert.equal(
  transferred.salaryMillions,
  originalPlayer.salaryMillions
);

assert.equal(
  transferred.salaryType,
  originalPlayer.salaryType
);

assert.equal(
  transferred.contractStatus,
  originalPlayer.contractStatus
);

console.log("Existing player contract preserved: PASS");

const resolvedRecord = awarded.dfaRecords!.find(
  entry => entry.id === claim.dfaRecordId
)!;

assert.equal(resolvedRecord.status, "claimed");
assert.equal(resolvedRecord.acquiringTeamId, receiverId);
assert.equal(resolvedRecord.resolvedDate, ready.currentDate);

console.log("DFA record resolved correctly: PASS");

const resolvedClaim = awarded.waiverClaims!.find(
  entry => entry.id === awardClaimId
)!;

assert.equal(resolvedClaim.status, "awarded");
assert.equal(resolvedClaim.resolvedDate, ready.currentDate);

console.log("Winning claim marked awarded: PASS");

assert.equal(
  awarded.transactions.length,
  ready.transactions.length + 1
);

const transaction = awarded.transactions.at(-1)!;

assert.equal(transaction.type, "roster-move");
assert.equal(transaction.date, ready.currentDate);
assert.deepEqual(transaction.playerIds, [playerId]);
assert.deepEqual(transaction.teamIds, [originId, receiverId]);

console.log("Waiver transaction recorded correctly: PASS");

assert.equal(awarded.players.length, ready.players.length);
assert.equal(awarded.teams.length, ready.teams.length);

console.log("League player and organization counts preserved: PASS");

assert.throws(
  () => awardWaiverClaim(
    awarded, awardClaimId, openingDate, championshipSeasonStartDates
  )
);

console.log("Duplicate award prevented: PASS");

assert.throws(
  () => awardWaiverClaim(
    pending, awardClaimId, openingDate, championshipSeasonStartDates
  ),
  /window has not closed/
);

console.log("Premature award prevented: PASS");

const competingSubmission = submitWaiverClaim(
  pending,
  claim.dfaRecordId,
  119
);

const competing = competingSubmission.universe;
competing.currentDate = ready.currentDate;

competing.teamStandings = [
  { teamId: 111, season: 2026, wins: 70, losses: 92 },
  { teamId: 119, season: 2026, wins: 90, losses: 72 },
];

assert.throws(
  () => awardWaiverClaim(
    competing,
    competingSubmission.claim.id,
    openingDate, championshipSeasonStartDates
  ),
  /confirmed winning waiver priority/
);

console.log("Lower-priority claim cannot receive player: PASS");

const competitiveAward = awardWaiverClaim(
  competing, awardClaimId, openingDate, championshipSeasonStartDates
);

assert.equal(
  competitiveAward.waiverClaims!.find(
    entry => entry.id === competingSubmission.claim.id
  )!.status,
  "unsuccessful"
);

console.log("Competing claim resolved as unsuccessful: PASS");

const tied = structuredClone(competing);

tied.teamStandings = [
  { teamId: 111, season: 2026, wins: 81, losses: 81 },
  { teamId: 119, season: 2026, wins: 81, losses: 81 },
  { teamId: 111, season: 2025, wins: 90, losses: 72 },
  { teamId: 119, season: 2025, wins: 70, losses: 92 },
];

assert.throws(
  () => awardWaiverClaim(tied, awardClaimId, openingDate, championshipSeasonStartDates),
  /confirmed winning waiver priority/
);

const tiedAward = awardWaiverClaim(
  tied, competingSubmission.claim.id, openingDate, championshipSeasonStartDates
);

assert.equal(
  tiedAward.players.find(
    player => player.id === playerId
  )!.organizationId,
  119
);

console.log("Historical priority enforced during award: PASS");

const unknownSalary = structuredClone(ready);

unknownSalary.players.find(
  player => player.id === playerId
)!.salaryMillions = null;

const unknownAward = awardWaiverClaim(
  unknownSalary, awardClaimId, openingDate, championshipSeasonStartDates
);

assert.equal(
  unknownAward.teams.find(
    team => team.id === receiverId
  )!.payrollKnown,
  false
);

console.log("Unknown salary preserves payroll uncertainty: PASS");

assert.deepEqual(ready, before);

console.log("Original universe preserved: PASS");

console.log("WAIVER CLAIM AWARD TRANSACTION TESTS: PASS");
