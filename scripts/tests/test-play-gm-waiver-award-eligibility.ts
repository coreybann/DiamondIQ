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

const validate = validateWaiverClaimAward;

assert.equal(validate(pending, awardClaimId).eligible, false);

console.log("Open waiver window blocks award: PASS");

const closed = structuredClone(pending);
closed.currentDate = closed.dfaRecords![0].waiverDeadline!;

assert.equal(validate(closed, awardClaimId).eligible, true);

console.log("Closed waiver window permits eligible award: PASS");

assert.equal(validate(closed, "missing-claim").eligible, false);

console.log("Unknown claim rejected: PASS");

const duplicate = structuredClone(closed);
duplicate.waiverClaims!.push(
  structuredClone(duplicate.waiverClaims![0])
);

assert.equal(validate(duplicate, awardClaimId).eligible, false);

console.log("Duplicate claim rejected: PASS");

const resolved = structuredClone(closed);
resolved.waiverClaims![0].status = "awarded";

assert.equal(validate(resolved, awardClaimId).eligible, false);

console.log("Previously resolved claim rejected: PASS");

const invalidResolution = structuredClone(closed);
invalidResolution.waiverClaims![0].resolvedDate =
  closed.currentDate;

assert.equal(
  validate(invalidResolution, awardClaimId).eligible,
  false
);

console.log("Invalid pending resolution data rejected: PASS");

const missingRecord = structuredClone(closed);
missingRecord.dfaRecords = [];

assert.equal(validate(missingRecord, awardClaimId).eligible, false);

console.log("Missing DFA record rejected: PASS");

const mismatch = structuredClone(closed);
mismatch.waiverClaims![0].playerId = 999999;

assert.equal(validate(mismatch, awardClaimId).eligible, false);

console.log("Mismatched claim and DFA record rejected: PASS");

const late = structuredClone(closed);
late.waiverClaims![0].submittedDate = closed.currentDate;

assert.equal(validate(late, awardClaimId).eligible, false);

console.log("Late waiver claim rejected: PASS");

const early = structuredClone(closed);
early.waiverClaims![0].submittedDate = "2026-01-01";

assert.equal(validate(early, awardClaimId).eligible, false);

console.log("Premature waiver claim rejected: PASS");

const missingTeam = structuredClone(closed);
missingTeam.teams = missingTeam.teams.filter(
  team => team.id !== 111
);

assert.equal(validate(missingTeam, awardClaimId).eligible, false);

console.log("Missing claiming organization rejected: PASS");

const missingPlayer = structuredClone(closed);
const claimedPlayerId = closed.waiverClaims![0].playerId;

missingPlayer.players = missingPlayer.players.filter(
  player => player.id !== claimedPlayerId
);

assert.equal(validate(missingPlayer, awardClaimId).eligible, false);

console.log("Missing claimed player rejected: PASS");

const wrongStatus = structuredClone(closed);
wrongStatus.players.find(
  player => player.id === claimedPlayerId
)!.onFortyMan = true;

assert.equal(validate(wrongStatus, awardClaimId).eligible, false);

console.log("Inconsistent player roster status rejected: PASS");

const conflicting = structuredClone(closed);
conflicting.teams.find(
  team => team.id === 111
)!.playerIds.push(claimedPlayerId);

assert.equal(validate(conflicting, awardClaimId).eligible, false);

console.log("Conflicting roster ownership rejected: PASS");

const full = structuredClone(closed);
const receivingTeam = full.teams.find(team => team.id === 111)!;
const template = full.players[0];

const existingCount = full.players.filter(
  player => player.organizationId === 111 && player.onFortyMan
).length;

for (let i = existingCount; i < 40; i++) {
  const id = 900000 + i;

  full.players.push({
    ...structuredClone(template),
    id,
    organizationId: 111,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
  });

  receivingTeam.playerIds.push(id);
}

assert.equal(validate(full, awardClaimId).eligible, false);

console.log("Full 40-man roster blocks award: PASS");

const originalAwardUniverse = structuredClone(closed);

validate(closed, awardClaimId);

assert.deepEqual(closed, originalAwardUniverse);

console.log("Original universe preserved: PASS");

console.log("\\nWAIVER CLAIM AWARD ELIGIBILITY TESTS: PASS");
