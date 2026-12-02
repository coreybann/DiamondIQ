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


import { resolveWaiverClaims } from "../../src/lib/play-gm/resolveWaiverClaims";

const resolve = resolveWaiverClaims;


const waiting = resolve(
  pending, recordId, openingDate, championshipSeasonStartDates
);

assert.equal(waiting.status, "waiting");
assert.equal(waiting.universe, pending);

console.log("Open waiver period waits for resolution: PASS");

const noClaims = structuredClone(ready);
noClaims.waiverClaims = [];

const unclaimed = resolve(
  noClaims, recordId, openingDate, championshipSeasonStartDates
);

assert.equal(unclaimed.status, "no-claims");
assert.equal(unclaimed.winningTeamId, null);
assert.notEqual(unclaimed.universe, noClaims);

console.log("Closed waiver period without claims detected: PASS");

assert.equal(
  unclaimed.universe.dfaRecords!.find(
    entry => entry.id === recordId
  )!.status,
  "cleared-waivers"
);

console.log("Unclaimed player automatically clears waivers: PASS");

assert.deepEqual(
  unclaimed.universe.players,
  noClaims.players
);

console.log("Player ownership and contract preserved: PASS");

assert.deepEqual(
  unclaimed.universe.teams,
  noClaims.teams
);

console.log("Organization payroll preserved: PASS");

assert.equal(
  unclaimed.universe.transactions.length,
  noClaims.transactions.length + 1
);

assert.equal(
  unclaimed.universe.transactions.at(-1)!.type,
  "roster-move"
);

console.log("Automatic clearance transaction recorded: PASS");

const repeatedClearance = resolve(
  unclaimed.universe,
  recordId,
  openingDate, championshipSeasonStartDates
);

assert.equal(repeatedClearance.status, "already-resolved");

assert.equal(
  repeatedClearance.universe,
  unclaimed.universe
);

console.log("Repeated resolution prevents duplicate clearance: PASS");

assert.equal(
  noClaims.dfaRecords!.find(
    entry => entry.id === recordId
  )!.status,
  "on-waivers"
);

console.log("Original waiver record preserved: PASS");

const single = resolve(
  ready, recordId, openingDate, championshipSeasonStartDates
);

assert.equal(single.status, "awarded");
assert.equal(single.winningTeamId, receiverId);
assert.equal(single.winningClaimId, awardClaimId);

console.log("Single eligible claim automatically awarded: PASS");

assert.equal(
  single.universe.players.find(
    player => player.id === playerId
  )!.organizationId,
  receiverId
);

console.log("Automatic resolution transfers player ownership: PASS");

const repeated = resolve(
  single.universe, recordId, openingDate, championshipSeasonStartDates
);

assert.equal(repeated.status, "already-resolved");
assert.equal(repeated.universe, single.universe);

console.log("Repeated resolution prevents duplicate award: PASS");

const second = submitWaiverClaim(
  pending, recordId, 119
);

const competing = second.universe;
competing.currentDate = ready.currentDate;

competing.teamStandings = [
  { teamId: 111, season: 2026, wins: 90, losses: 72 },
  { teamId: 119, season: 2026, wins: 70, losses: 92 },
];


// Verify repeat-claim restrictions during actual player transfers.
{
  const pendingClaims = (competing.waiverClaims ?? []).filter(
    claim =>
      claim.dfaRecordId === recordId &&
      claim.status === "pending"
  );

  const preferred = pendingClaims.find(
    claim => claim.claimingTeamId === 119
  );

  if (!preferred) {
    throw new Error("Expected preferred claimant.");
  }

  const restrictedUniverse = {
    ...competing,
    waiverClaims: [
      ...(competing.waiverClaims ?? []),
      {
        ...preferred,
        id: "historical-repeat-claim-test",
        dfaRecordId: "historical-repeat-dfa",
        submittedDate: "2026-07-10",
        resolvedDate: "2026-07-12",
        status: "awarded" as const,
        resolutionReason: "Historical claim awarded.",
      },
    ],
  };

  const result = resolve(
    restrictedUniverse,
    recordId,
    openingDate,
    championshipSeasonStartDates
  );

  if (
    result.status !== "awarded" ||
    result.winningTeamId !== 111
  ) {
    throw new Error(
      "Repeat-claim restriction failed during resolution."
    );
  }

  const transferredPlayer = result.universe.players.find(
    player => player.id === preferred.playerId
  );

  if (transferredPlayer?.organizationId !== 111) {
    throw new Error(
      "Repeat-claim winner did not receive player."
    );
  }

  console.log("Repeat-claim priority enforced during resolution: PASS");
  console.log("Player transferred to unrestricted claimant: PASS");
}

const competitive = resolve(
  competing, recordId, openingDate, championshipSeasonStartDates
);

assert.equal(competitive.status, "awarded");
assert.equal(competitive.winningTeamId, 119);
assert.equal(competitive.winningClaimId, second.claim.id);

console.log("Highest-priority competing claim automatically awarded: PASS");

assert.equal(
  competitive.universe.waiverClaims!.find(
    entry => entry.id === awardClaimId
  )!.status,
  "unsuccessful"
);

console.log("Losing claim automatically resolved: PASS");

const leagueTie = structuredClone(competing);

leagueTie.teamStandings = [
  { teamId: 111, season: 2026, wins: 81, losses: 81 },
  { teamId: 119, season: 2026, wins: 81, losses: 81 },
  { teamId: 111, season: 2025, wins: 90, losses: 72 },
  { teamId: 119, season: 2025, wins: 70, losses: 92 },
];

const leagueWinner = resolve(
  leagueTie, recordId, openingDate, championshipSeasonStartDates
);

assert.equal(leagueWinner.status, "awarded");
assert.equal(leagueWinner.winningTeamId, 119);

console.log("Historical tiebreaker applied regardless of league: PASS");

const tied = structuredClone(competing);

tied.teams.push({
  ...structuredClone(tied.teams.find(team => team.id === 119)!),
  id: 110,
  name: "Baltimore Orioles",
  abbreviation: "BAL",
  playerIds: [],
  payrollMillions: 0,
  payrollKnown: true,
});

tied.waiverClaims!.find(
  entry => entry.id === second.claim.id
)!.claimingTeamId = 110;

tied.teamStandings = [
  { teamId: 111, season: 2026, wins: 81, losses: 81 },
  { teamId: 110, season: 2026, wins: 81, losses: 81 },
];

const unresolved = resolve(
  tied, recordId, openingDate, championshipSeasonStartDates
);

assert.equal(unresolved.status, "unresolved-tie");
assert.equal(unresolved.winningTeamId, null);
assert.equal(unresolved.universe, tied);

console.log("Unresolved priority tie prevents automatic award: PASS");

const invalid = structuredClone(ready);

invalid.waiverClaims![0].submittedDate =
  invalid.currentDate;

const review = resolve(
  invalid, recordId, openingDate, championshipSeasonStartDates
);

assert.equal(review.status, "requires-review");
assert.equal(review.universe, invalid);

console.log("Invalid claim flagged for review: PASS");

assert.throws(
  () => resolve(ready, "missing-record", openingDate, championshipSeasonStartDates),
  /Missing or duplicate DFA record/
);

console.log("Unknown DFA record rejected: PASS");

const duplicateRecord = structuredClone(ready);

duplicateRecord.dfaRecords!.push(
  structuredClone(duplicateRecord.dfaRecords![0])
);

assert.throws(
  () => resolve(duplicateRecord, recordId, openingDate, championshipSeasonStartDates),
  /Missing or duplicate DFA record/
);

console.log("Duplicate DFA record rejected: PASS");

assert.deepEqual(ready, before);

console.log("Original universe preserved: PASS");

console.log("AUTOMATIC WAIVER CLAIM RESOLUTION TESTS: PASS");
