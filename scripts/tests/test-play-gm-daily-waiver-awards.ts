import {
  runDailyWaiverResolution,
} from "../../src/lib/play-gm/runDailyWaiverResolution";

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

function pass(label: string) {
  console.log(label + ": PASS");
}

const claimed = submittedAward.universe;

const deadline = claimed.dfaRecords!.find(
  record => record.id === recordId
)!.waiverDeadline!;

const ready: GMUniverse = {
  ...claimed,
  currentDate: new Date(
    Date.parse(deadline + "T00:00:00Z") + 86400000
  ).toISOString().slice(0, 10),
};

const before = structuredClone(ready);

function run(input: GMUniverse) {
  return runDailyWaiverResolution(
    input,
    "2027-04-01",
    ["2026-03-25", "2027-04-01"]
  );
}

const daily = run(ready);

assert.equal(daily.summary.evaluated, 1);
assert.equal(daily.summary.awarded, 1);
assert.equal(daily.summary.executionErrors, 0);
pass("Daily processing successfully awards waiver claim");

const player = daily.universe.players.find(
  p => p.id === 100
)!;

assert.equal(player.organizationId, 111);
pass("Player ownership transferred");

assert.equal(player.onFortyMan, true);
assert.equal(player.onActiveRoster, false);
pass("Receiving roster status correctly assigned");

const originating = daily.universe.teams.find(
  team => team.id === 147
)!;

const receiving = daily.universe.teams.find(
  team => team.id === 111
)!;

assert.equal(originating.playerIds.includes(100), false);
assert.equal(receiving.playerIds.includes(100), true);
pass("Organization memberships correctly updated");

assert.equal(
  originating.payrollMillions,
  before.teams.find(t => t.id === 147)!.payrollMillions - 8
);
pass("Originating payroll correctly reduced");

assert.equal(
  receiving.payrollMillions,
  before.teams.find(t => t.id === 111)!.payrollMillions + 8
);
pass("Receiving payroll correctly increased");

assert.equal(player.salaryMillions, 8);
assert.equal(player.contractStatus, "Under contract");
pass("Existing player contract preserved");

const record = daily.universe.dfaRecords!.find(
  r => r.id === recordId
)!;

assert.equal(record.status, "claimed");
assert.equal(record.acquiringTeamId, 111);
pass("DFA record correctly resolved");

assert.equal(
  daily.universe.waiverClaims!.filter(
    claim => claim.status === "awarded"
  ).length,
  1
);
pass("Winning waiver claim recorded");

assert.equal(
  daily.universe.transactions.length,
  before.transactions.length + 1
);
pass("Waiver award transaction recorded");

assert.equal(
  daily.universe.players.length,
  before.players.length
);
pass("League player count preserved");

assert.equal(
  daily.universe.currentDate,
  ready.currentDate
);
pass("Simulation calendar preserved");

const repeated = run(daily.universe);

assert.equal(repeated.summary.awarded, 0);
assert.equal(repeated.summary.updated, 0);
assert.deepEqual(repeated.universe, daily.universe);
pass("Repeated processing prevents duplicate awards");

assert.deepEqual(ready, before);
pass("Original universe preserved");

console.log("\nDAILY WAIVER AWARD TESTS: PASS");
