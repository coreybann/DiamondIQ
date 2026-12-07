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


const known = structuredClone(available);
known.teams[0].payrollKnown = false;

const knownBefore = structuredClone(known);

const knownReserveBefore =
  estimateUnknownPayrollReserve(known, 147);

const knownAfter =
  designatePlayerForAssignment(known, 147, 100);

const knownReserveAfter =
  estimateUnknownPayrollReserve(knownAfter, 147);

assert.equal(
  knownReserveAfter.knownPayrollMillions,
  knownReserveBefore.knownPayrollMillions
);

console.log("Known DFA salary remains included: PASS");

assert.equal(
  knownReserveAfter.knownSalaryCount,
  knownReserveBefore.knownSalaryCount
);

console.log("Known salary coverage preserved: PASS");

assert.equal(
  knownAfter.teams[0].payrollMillions,
  known.teams[0].payrollMillions
);

console.log("DFA does not reduce organizational payroll: PASS");

const unknown = structuredClone(known);

const unknownPlayer = unknown.players.find(
  player => player.id === 100
)!;

unknownPlayer.salaryMillions = null;
unknownPlayer.salaryType = "unknown";

const unknownBefore = structuredClone(unknown);

const reserveBefore =
  estimateUnknownPayrollReserve(unknown, 147);

const unknownAfter =
  designatePlayerForAssignment(unknown, 147, 100);

const reserveAfter =
  estimateUnknownPayrollReserve(unknownAfter, 147);

assert.equal(
  reserveAfter.reserveMillions,
  reserveBefore.reserveMillions
);

console.log("Unknown DFA salary reserve preserved: PASS");

assert.equal(
  reserveAfter.unknownSalaryCount,
  reserveBefore.unknownSalaryCount
);

console.log("Unknown salary count preserved: PASS");

assert.equal(
  reserveAfter.estimatedPayrollMillions,
  reserveBefore.estimatedPayrollMillions
);

console.log("Estimated payroll unchanged after DFA: PASS");

assert.equal(
  reserveAfter.salaryCoveragePercent,
  reserveBefore.salaryCoveragePercent
);

console.log("Salary coverage percentage preserved: PASS");

assert.ok(
  reserveAfter.unknownPlayers.some(
    player => player.playerId === 100
  )
);

console.log("Designated player remains in unknown salary obligations: PASS");

const flexibilityBefore =
  evaluateAIBiddingFlexibility(unknown, 147);

const flexibilityAfter =
  evaluateAIBiddingFlexibility(unknownAfter, 147);

assert.deepEqual(
  flexibilityAfter,
  flexibilityBefore
);

console.log("DFA cannot artificially increase bidding flexibility: PASS");

assert.deepEqual(known, knownBefore);
assert.deepEqual(unknown, unknownBefore);

console.log("Original universes preserved: PASS");

console.log("\nDFA PAYROLL COMPARISON");

console.table([
  {
    scenario: "Known salary before DFA",
    knownPayroll: knownReserveBefore.knownPayrollMillions,
    unknownReserve: knownReserveBefore.reserveMillions,
    estimatedPayroll: knownReserveBefore.estimatedPayrollMillions,
  },
  {
    scenario: "Known salary after DFA",
    knownPayroll: knownReserveAfter.knownPayrollMillions,
    unknownReserve: knownReserveAfter.reserveMillions,
    estimatedPayroll: knownReserveAfter.estimatedPayrollMillions,
  },
  {
    scenario: "Unknown salary before DFA",
    knownPayroll: reserveBefore.knownPayrollMillions,
    unknownReserve: reserveBefore.reserveMillions,
    estimatedPayroll: reserveBefore.estimatedPayrollMillions,
  },
  {
    scenario: "Unknown salary after DFA",
    knownPayroll: reserveAfter.knownPayrollMillions,
    unknownReserve: reserveAfter.reserveMillions,
    estimatedPayroll: reserveAfter.estimatedPayrollMillions,
  },
]);

console.log("\nDFA PAYROLL PROTECTION TESTS: PASS");
