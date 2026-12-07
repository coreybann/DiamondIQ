import {
  buildDeferredElectionMarketValuations,
} from "../../src/lib/play-gm/buildDeferredElectionMarketValuations";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  runDynamicDeferredElectionRound as productionRunDynamicDeferredElectionRound,
} from "../../src/lib/play-gm/runDynamicDeferredElectionRound";
import {
  evaluateFreeAgentValue,
} from "../../src/lib/play-gm/evaluateFreeAgentValue";

function fixture(): GMUniverse {
  return {
    schemaVersion: 1,
    initializedAt: "2026-11-14",
    currentDate: "2026-11-18",
    season: 2027,

    teams: [{
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [100],
      payrollMillions: 120,
      payrollKnown: true,
    }],

    players: [{
      id: 100,
      name: "Test Player",
      age: 25,
      position: "SS",
      bats: "R",
      throws: "R",
      organizationId: 147,
      rosterStatus: "designated-for-assignment",
      onFortyMan: false,
      onActiveRoster: false,
      salaryMillions: 1.5,
      salaryType: "listed",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
      assignmentRights: {
        majorLeagueServiceDays: 100,
        previousCareerOutrights: 0,
        priorSeasonSuperTwo: false,
      },
    }],

    transactions: [],

    dfaRecords: [{
      id: "dfa-1",
      playerId: 100,
      teamId: 147,
      designationDate: "2026-11-14",
      resolutionDeadline: "2026-11-21",
      status: "cleared-waivers",
      waiverStartDate: "2026-11-15",
      waiverDeadline: "2026-11-17",
      resolvedDate: null,
      acquiringTeamId: null,
      salaryMillionsAtDesignation: 1.5,
    }],

    waiverClaims: [],
  };
}


function pass(label: string) {
  console.log(`${label}: PASS`);
}

const universe = fixture();

const playerId = universe.players[0].id;
const teamId = universe.teams[0].id;
const recordId = universe.dfaRecords![0].id;

universe.players[0]
  .assignmentRights!.majorLeagueServiceDays = 516;

const assigned = outrightPlayerAssignment(
  universe,
  teamId,
  recordId,
  {
    playerId,
    dfaRecordId: recordId,
    decision: "accept-assignment",
    decisionDate: universe.currentDate,
    writtenConsent: false,
  }
);


const calendar = {
  season: 2027,
  seasonEndDate: "2027-10-03",
};

const eligible: GMUniverse = {
  ...structuredClone(assigned),
  currentDate: "2027-10-10",
};

for (let index = 0; index < 8; index++) {
  const depthPlayer = {
    ...structuredClone(eligible.players[0]),
    id: 1000 + index,
    name: `Depth Player ${index}`,
    rosterStatus: "40-man" as const,
    onFortyMan: true,
    onActiveRoster: false,
    assignmentRights: undefined,
  };

  eligible.players.push(depthPlayer);
  eligible.teams[0].playerIds.push(depthPlayer.id);
}

type Projections = Parameters<
  typeof runDynamicDeferredElectionRound
>[3];

const projections: Projections = new Map();

const valuation = evaluateFreeAgentValue(
  {
    playerId,
    age: 28,
    position: eligible.players[0].position,
    war2025_2026: 3,
  },
  projections
);

const valuations = [
  {
    ...valuation,
    projectedWar: 1.5,
    marketContract: {
      ...valuation.marketContract,
      years: 3,
      aavMillions: 5,
    },
  },
];

const risk = new Map([[playerId, 0]]);
const provider = () => calendar;


const before = structuredClone(eligible);
const historical = new Map([[playerId, 3]]);
const historicalBefore = new Map(historical);

const generated = buildDeferredElectionMarketValuations(
  eligible,
  [],
  projections,
  historical
);

assert.deepEqual(
  generated.generatedPlayerIds,
  [playerId]
);
assert.equal(generated.valuations.length, 1);
pass("Missing deferred election market valuation generated");

assert.equal(
  generated.valuations[0].projectedWar,
  1.5
);
pass("Historical WAR supports projected performance");

assert.ok(
  generated.valuations[0].marketContract.aavMillions > 0
);
pass("Existing contract projection model reused");

assert.deepEqual(
  generated.missingPlayerIds,
  []
);
pass("Complete market information recognized");

const existing = buildDeferredElectionMarketValuations(
  eligible,
  valuations,
  projections,
  historical
);

assert.deepEqual(existing.valuations, valuations);
assert.equal(existing.generatedPlayerIds.length, 0);
pass("Existing market valuations preserved");

const missing = buildDeferredElectionMarketValuations(
  eligible,
  [],
  projections,
  new Map()
);

assert.deepEqual(missing.missingPlayerIds, [playerId]);
assert.equal(missing.valuations.length, 0);
pass("Missing historical performance remains unknown");

const invalidAge = structuredClone(eligible);
invalidAge.players[0].age = null;

assert.deepEqual(
  buildDeferredElectionMarketValuations(
    invalidAge, [], projections, historical
  ).missingPlayerIds,
  [playerId]
);
pass("Missing player age prevents unsupported valuation");

const invalidPosition = structuredClone(eligible);
invalidPosition.players[0].position = "";

assert.deepEqual(
  buildDeferredElectionMarketValuations(
    invalidPosition, [], projections, historical
  ).missingPlayerIds,
  [playerId]
);
pass("Missing player position prevents unsupported valuation");

const negativeWar = buildDeferredElectionMarketValuations(
  eligible,
  [],
  projections,
  new Map([[playerId, -1]])
);

assert.equal(negativeWar.valuations.length, 1);
assert.equal(negativeWar.valuations[0].projectedWar, 0);
pass("Negative historical WAR supported");

const completed = structuredClone(eligible);

completed.players[0]
  .assignmentRights!
  .deferredOutrightElection!.status = "expired";

assert.equal(
  buildDeferredElectionMarketValuations(
    completed, [], projections, historical
  ).valuations.length,
  0
);
pass("Resolved election candidates excluded");

assert.throws(
  () => buildDeferredElectionMarketValuations(
    eligible,
    [...valuations, ...valuations],
    projections,
    historical
  ),
  /Duplicate player market valuation/
);
pass("Duplicate market valuations rejected");

const duplicate = structuredClone(eligible);
duplicate.players.push(
  structuredClone(duplicate.players[0])
);

assert.throws(
  () => buildDeferredElectionMarketValuations(
    duplicate, [], projections, historical
  ),
  /Duplicate league player ID/
);
pass("Duplicate league players rejected");

const dynamic = runDynamicDeferredElectionRound(
  eligible,
  provider,
  [],
  projections,
  risk,
  historical
);

assert.deepEqual(
  dynamic.generatedMarketValuationPlayerIds,
  [playerId]
);

assert.equal(dynamic.marketValuations.length, 1);
assert.equal(dynamic.summary.executionErrors, 0);
assert.equal(dynamic.summary.requiresReview, 0);

assert.equal(
  dynamic.summary.electedFreeAgency +
    dynamic.summary.remained,
  1
);
pass("Generated valuation reaches dynamic decision engine");

const unresolved = runDynamicDeferredElectionRound(
  eligible,
  provider,
  [],
  projections,
  risk
);

assert.deepEqual(
  unresolved.missingMarketValuationPlayerIds,
  [playerId]
);
assert.equal(unresolved.summary.requiresReview, 1);
assert.equal(unresolved.summary.updated, 0);
pass("Missing market information prevents automatic decisions");

assert.deepEqual(eligible, before);
assert.deepEqual(historical, historicalBefore);
pass("Original universe and historical inputs preserved");

console.log(
  "\nDEFERRED MARKET VALUATION TESTS: PASS"
);


function runDynamicDeferredElectionRound(
  ...args: Parameters<typeof productionRunDynamicDeferredElectionRound>
) {
  const universe = args[0];

  const confirmations = new Map(
    universe.players.map(player => [
      player.id,
      {
        forfeitsTerminationPay: false,
        writtenAssociationConfirmation: false,
      },
    ])
  );

  args[6] = confirmations;

  return productionRunDynamicDeferredElectionRound(...args);
}
