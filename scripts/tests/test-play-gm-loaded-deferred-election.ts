import {
  loadFinanciallyEvaluatedDeferredElectionRound as productionLoadFinanciallyEvaluatedDeferredElectionRound,
} from "../../src/lib/play-gm/loadFinanciallyEvaluatedDeferredElectionRound";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  runDynamicDeferredElectionRound,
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


async function main() {
  const before = structuredClone(eligible);
  const originalFetch = globalThis.fetch;

  const protections = new Map([
    [
      playerId,
      {
        remainingGuaranteedSalaryMillions: 15,
        guaranteedSalaryProtectedOnElectionMillions: 15,
      },
    ],
  ]);

  const payrollInclusion = new Map([[playerId, 5]]);

  const protectionsBefore = structuredClone(protections);

  const csv = [
    "mlb_player_id,season,total_fwar",
    `${playerId},2024,9`,
    `${playerId},2025,1.4`,
    `${playerId},2026,1.6`,
    "9999,2026,2.5",
  ].join("\n");

  let fetchCalls = 0;

  try {
    globalThis.fetch = async input => {
      fetchCalls++;

      assert.equal(
        String(input),
        "/data/player-fwar-2024-2026-with-mlbamid.csv"
      );

      return new Response(csv, { status: 200 });
    };

    const loaded =
      await loadFinanciallyEvaluatedDeferredElectionRound(
        eligible,
        provider,
        [],
        projections,
        protections,
        payrollInclusion
      );

    assert.equal(fetchCalls, 1);
    pass("Historical WAR dataset loaded");

    assert.equal(loaded.historicalWarPlayerCount, 2);
    pass("Historical player records correctly aggregated");

    assert.deepEqual(
      loaded.generatedMarketValuationPlayerIds,
      [playerId]
    );
    pass("Missing market valuation automatically generated");

    assert.equal(
      loaded.marketValuations.find(
        entry => entry.playerId === playerId
      )?.projectedWar,
      1.5
    );
    pass("Correct historical seasons used for valuation");

    assert.equal(
      loaded.salaryRiskByPlayer.get(playerId),
      0
    );
    pass("Contractual protection reaches loaded pipeline");

    assert.equal(loaded.summary.executionErrors, 0);
    assert.equal(loaded.summary.requiresReview, 0);
    pass("Loaded financial decision context complete");

    const elected =
      await loadFinanciallyEvaluatedDeferredElectionRound(
        eligible,
        provider,
        valuations,
        projections,
        protections,
        payrollInclusion
      );

    assert.equal(elected.summary.electedFreeAgency, 1);
    pass("Loaded pipeline executes deferred election");

    const obligation =
      elected.universe.retainedSalaryObligations![0];

    assert.equal(obligation.totalRetainedSalaryMillions, 15);
    assert.equal(obligation.totalForfeitedSalaryMillions, 0);
    pass("Contractual obligations recorded correctly");

    assert.equal(obligation.payrollIncludedSalaryMillions, 5);
    pass("Confirmed payroll inclusion reaches salary ledger");

    assert.equal(
      elected.universe.teams[0].payrollMillions,
      eligible.teams[0].payrollMillions
    );
    pass("Existing payroll balance preserved");

    const unknown =
      await loadFinanciallyEvaluatedDeferredElectionRound(
        eligible,
        provider,
        valuations,
        projections,
        new Map()
      );

    assert.equal(unknown.summary.requiresReview, 1);
    assert.equal(unknown.summary.updated, 0);
    pass("Missing contractual protection prevents election");

    const repeated =
      await loadFinanciallyEvaluatedDeferredElectionRound(
        elected.universe,
        provider,
        valuations,
        projections,
        protections,
        payrollInclusion
      );

    assert.equal(repeated.summary.evaluated, 0);
    assert.equal(repeated.summary.updated, 0);
    pass("Repeated loaded rounds prevent duplicate elections");

    await assert.rejects(
      () => loadFinanciallyEvaluatedDeferredElectionRound(
        { ...eligible, season: 2028 },
        provider,
        valuations,
        projections,
        protections
      )
    );
    pass("Unsupported historical reference seasons rejected");

    globalThis.fetch = async () =>
      new Response("Unavailable", { status: 503 });

    await assert.rejects(
      () => loadFinanciallyEvaluatedDeferredElectionRound(
        eligible,
        provider,
        valuations,
        projections,
        protections
      )
    );
    pass("Historical dataset failure handled safely");

    assert.deepEqual(eligible, before);
    assert.deepEqual(protections, protectionsBefore);
    assert.equal(payrollInclusion.get(playerId), 5);
    pass("Original universe and financial inputs preserved");

    console.log(
      "\nLOADED DEFERRED ELECTION TESTS: PASS"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});


function loadFinanciallyEvaluatedDeferredElectionRound(
  ...args: Parameters<typeof productionLoadFinanciallyEvaluatedDeferredElectionRound>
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

  return productionLoadFinanciallyEvaluatedDeferredElectionRound(...args);
}
