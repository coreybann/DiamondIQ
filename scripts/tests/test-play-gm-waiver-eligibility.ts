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

function expectRejected(
  universe: typeof waived,
  teamId: number,
  reason: RegExp,
  id = recordId
) {
  const result = validateWaiverClaim(
    universe, id, teamId
  );

  assert.equal(result.eligible, false);
  assert.match(result.reason, reason);
}

const eligible = validateWaiverClaim(
  waived, recordId, 111
);

assert.equal(eligible.eligible, true);

console.log("Eligible organization approved: PASS");

expectRejected(
  waived, 147, /cannot claim their own/
);

console.log("Own organization claim rejected: PASS");

expectRejected(
  waived, 999, /Claiming organization not found/
);

console.log("Unknown claiming organization rejected: PASS");

expectRejected(
  waived, 111, /DFA record not found/, "missing"
);

console.log("Missing DFA record rejected: PASS");

expectRejected(
  designated, 111, /window is not open/
);

console.log("Pending designation unavailable for claims: PASS");

const finalDay = validateWaiverClaim(
  {
    ...waived,
    currentDate: "2026-12-14",
  },
  recordId,
  111
);

assert.equal(finalDay.eligible, true);

console.log("Final claim day accepted: PASS");

expectRejected(
  {
    ...waived,
    currentDate: "2026-12-15",
  },
  111,
  /window is not open/
);

console.log("Deadline-day claim rejected: PASS");

expectRejected(
  {
    ...waived,
    currentDate: "2026-12-16",
  },
  111,
  /window is not open/
);

console.log("Expired waiver claim rejected: PASS");

const duplicate = structuredClone(waived);

duplicate.waiverClaims = [{
  id: "existing-claim",
  dfaRecordId: recordId,
  playerId: 100,
  originatingTeamId: 147,
  claimingTeamId: 111,
  submittedDate: "2026-12-12",
  status: "pending",
  resolvedDate: null,
  resolutionReason: null,
}];

expectRejected(
  duplicate, 111, /already has a pending waiver claim/
);

console.log("Duplicate pending claim rejected: PASS");

const withdrawn = structuredClone(duplicate);

withdrawn.waiverClaims![0].status = "withdrawn";
withdrawn.waiverClaims![0].resolvedDate = "2026-12-12";

assert.equal(
  validateWaiverClaim(
    withdrawn, recordId, 111
  ).eligible,
  true
);

console.log("Withdrawn claim does not block new submission: PASS");

const full = structuredClone(waived);

const claimingTeam = full.teams.find(
  team => team.id === 111
)!;

const template = full.players.find(
  player => player.id === 100
)!;

const currentCount = full.players.filter(
  player =>
    player.organizationId === 111 &&
    player.onFortyMan
).length;

for (let i = currentCount; i < 40; i++) {
  const playerId = 900000 + i;

  full.players.push({
    ...template,
    id: playerId,
    name: `Roster Player ${i}`,
    organizationId: 111,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
  });

  claimingTeam.playerIds.push(playerId);
}

expectRejected(
  full, 111, /no available 40-man roster space/
);

console.log("Full 40-man roster claim rejected: PASS");

const invalidRoster = structuredClone(waived);

invalidRoster.players.find(
  player => player.id === 100
)!.onFortyMan = true;

expectRejected(
  invalidRoster, 111, /Invalid designated player roster status/
);

console.log("Invalid designated player roster rejected: PASS");

const conflictingOwnership = structuredClone(waived);

conflictingOwnership.teams.find(
  team => team.id === 111
)!.playerIds.push(100);

expectRejected(
  conflictingOwnership, 111, /Conflicting player roster ownership/
);

console.log("Conflicting roster ownership rejected: PASS");

const duplicateRecord = structuredClone(waived);

duplicateRecord.dfaRecords!.push({
  ...duplicateRecord.dfaRecords![0],
  id: "duplicate-dfa-record",
});

expectRejected(
  duplicateRecord, 111, /Duplicate unresolved DFA records/
);

console.log("Duplicate unresolved DFA rejected: PASS");

const resolved = structuredClone(waived);

resolved.currentDate = "2026-12-14";
resolved.dfaRecords![0].status = "outrighted";
resolved.dfaRecords![0].resolvedDate = "2026-12-14";

expectRejected(
  resolved, 111, /window is not open/
);

console.log("Resolved designation unavailable for claims: PASS");

assert.deepEqual(waived, before);

console.log("Original universe preserved: PASS");

console.log("\nWAIVER CLAIM ELIGIBILITY TESTS: PASS");
