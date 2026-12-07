import { withdrawWaiverClaim } from "../../src/lib/play-gm/withdrawWaiverClaim";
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


const first = submitWaiverClaim(
  waived, recordId, 111
);

const second = submitWaiverClaim(
  first.universe, recordId, 119
);

const pending = second.universe;
const claimId = first.claim.id;
const before = structuredClone(pending);


{
  const testUniverse = submitWaiverClaim(
    structuredClone(waived),
    waived.dfaRecords![0].id,
    111
  ).universe;
  const registeredClaim = testUniverse.waiverClaims!.find(
    entry => entry.status === "pending"
  )!;

  assert.ok(registeredClaim);

  const snapshot = structuredClone(testUniverse);

  const attempt = (universe = testUniverse) =>
    withdrawWaiverClaim(
      universe,
      registeredClaim.claimingTeamId,
      registeredClaim.id
    );

  assert.throws(
    () => attempt(),
    /Registered waiver claims are irrevocable/
  );

  console.log("Registered claim withdrawal prohibited: PASS");

  const later = structuredClone(testUniverse);
  later.currentDate = "2026-12-13";

  assert.throws(
    () => attempt(later),
    /Registered waiver claims are irrevocable/
  );

  console.log("Withdrawal prohibited throughout claim window: PASS");

  const closed = structuredClone(testUniverse);
  closed.currentDate = "2026-12-14";

  assert.throws(
    () => attempt(closed),
    /Registered waiver claims are irrevocable/
  );

  console.log("Withdrawal prohibited after claim deadline: PASS");

  assert.throws(
    () => withdrawWaiverClaim(
      testUniverse,
      registeredClaim.originatingTeamId,
      registeredClaim.id
    ),
    /belongs to another organization/
  );

  console.log("Claim ownership validation preserved: PASS");

  assert.throws(
    () => withdrawWaiverClaim(
      testUniverse,
      registeredClaim.claimingTeamId,
      "missing-claim"
    ),
    /Waiver claim not found/
  );

  console.log("Unknown claim rejected: PASS");

  const duplicate = structuredClone(testUniverse);

  duplicate.waiverClaims!.push(
    structuredClone(registeredClaim)
  );

  assert.throws(
    () => attempt(duplicate),
    /Duplicate waiver claim identifiers/
  );

  console.log("Duplicate claim identifiers rejected: PASS");

  const missingTeam = structuredClone(testUniverse);

  missingTeam.teams = missingTeam.teams.filter(
    team => team.id !== registeredClaim.claimingTeamId
  );

  assert.throws(
    () => attempt(missingTeam),
    /Claiming organization not found/
  );

  console.log("Unknown claiming organization rejected: PASS");

  const legacy = structuredClone(testUniverse);

  const legacyClaim = legacy.waiverClaims!.find(
    entry => entry.id === registeredClaim.id
  )!;

  legacyClaim.status = "withdrawn";
  legacyClaim.resolvedDate = legacy.currentDate;
  legacyClaim.resolutionReason = "Historical withdrawal.";

  const legacySnapshot = structuredClone(legacy);

  assert.throws(
    () => attempt(legacy),
    /Registered waiver claims are irrevocable/
  );

  assert.deepEqual(legacy, legacySnapshot);

  console.log("Historical withdrawn claim preserved: PASS");

  assert.deepEqual(testUniverse, snapshot);

  console.log("Original universe preserved: PASS");

  console.log("WAIVER CLAIM IRREVOCABILITY TESTS: PASS");
}
