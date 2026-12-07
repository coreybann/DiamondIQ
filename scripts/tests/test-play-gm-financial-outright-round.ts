import {
  applyRetainedSalarySchedule,
} from "../../src/lib/play-gm/applyRetainedSalarySchedule";
import {
  reconcileTeamRetainedPayroll,
} from "../../src/lib/play-gm/reconcileTeamRetainedPayroll";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import type {
  PlayerWarProjection,
} from "../../src/lib/play-gm/loadPlayerWarProjections";
import type {
  GMOutrightContractProtection,
} from "../../src/lib/play-gm/evaluateOutrightSalaryExposure";
import {
  evaluateFreeAgentValue,
} from "../../src/lib/play-gm/evaluateFreeAgentValue";
import {
  runFinanciallyEvaluatedOutrightResolutionRound,
} from "../../src/lib/play-gm/runFinanciallyEvaluatedOutrightResolutionRound";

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

const projections = new Map<number, PlayerWarProjection>([
  [100, {
    playerId: 100,
    projectedWar: 1.5,
    season: 2027,
  }],
]);

const historical = new Map([[100, 3]]);

const veteran = fixture();

veteran.players[0]
  .assignmentRights!.majorLeagueServiceDays = 860;

const before = structuredClone(veteran);

const protectedContracts =
  new Map<number, GMOutrightContractProtection>([
    [100, {
      remainingGuaranteedSalaryMillions: 12,
      guaranteedSalaryProtectedOnElectionMillions: 12,
    }],
  ]);

const protectedBefore =
  structuredClone(protectedContracts);

const protectedRound =
  runFinanciallyEvaluatedOutrightResolutionRound(
    veteran,
    [],
    projections,
    historical,
    protectedContracts
  );

assert.deepEqual(
  protectedRound.generatedMarketValuationPlayerIds,
  [100]
);
pass("Market valuation automatically generated");

assert.equal(
  protectedRound.financials.salaryRiskByPlayer.get(100),
  0
);
pass("Contractual salary protection automatically evaluated");

assert.equal(
  protectedRound.normalization
    .annualizedRiskByPlayer.get(100),
  0
);
pass("Confirmed zero exposure reaches decision pipeline");

assert.equal(protectedRound.summary.executed, 1);
assert.equal(protectedRound.summary.executionErrors, 0);
pass("Complete financial context enables execution");

const unknownRound =
  runFinanciallyEvaluatedOutrightResolutionRound(
    veteran,
    [],
    projections,
    historical,
    new Map()
  );

assert.equal(unknownRound.summary.requiresReview, 1);
assert.equal(unknownRound.summary.executed, 0);
pass("Unknown contractual protection blocks automatic decisions");

const base = evaluateFreeAgentValue(
  {
    playerId: 100,
    age: veteran.players[0].age!,
    position: veteran.players[0].position,
    war2025_2026: 3,
  },
  projections
);

const valuation = {
  ...base,
  marketContract: {
    ...base.marketContract,
    years: 3,
    aavMillions: 4,
  },
};

const exposed = fixture();

exposed.players[0]
  .assignmentRights!.majorLeagueServiceDays = 516;

const exposedRound =
  runFinanciallyEvaluatedOutrightResolutionRound(
    exposed,
    [valuation],
    projections,
    historical,
    new Map([[100, {
      remainingGuaranteedSalaryMillions: 15,
      guaranteedSalaryProtectedOnElectionMillions: 0,
    }]])
  );

assert.equal(
  exposedRound.financials.salaryRiskByPlayer.get(100),
  15
);
pass("Total multiyear salary exposure retained");

assert.equal(
  exposedRound.normalization
    .annualizedRiskByPlayer.get(100),
  5
);
pass("Multiyear exposure normalized automatically");

assert.equal(exposedRound.summary.outrighted, 1);
assert.equal(exposedRound.summary.electedFreeAgency, 0);
pass("Financial exposure influences player decision");

const unrestricted =
  runFinanciallyEvaluatedOutrightResolutionRound(
    fixture(),
    [],
    new Map(),
    new Map(),
    new Map()
  );

assert.equal(unrestricted.summary.outrighted, 1);
pass("Unrestricted assignment remains executable");

const missingMarket =
  runFinanciallyEvaluatedOutrightResolutionRound(
    veteran,
    [],
    projections,
    new Map(),
    protectedContracts
  );

assert.equal(missingMarket.summary.requiresReview, 1);
assert.equal(missingMarket.summary.executed, 0);
pass("Missing market valuation prevents unsupported decisions");

const repeated =
  runFinanciallyEvaluatedOutrightResolutionRound(
    protectedRound.universe,
    [],
    projections,
    historical,
    protectedContracts
  );

assert.equal(repeated.summary.executed, 0);
assert.equal(repeated.summary.evaluated, 0);
pass("Completed transactions cannot execute twice");

assert.deepEqual(veteran, before);
assert.deepEqual(protectedContracts, protectedBefore);
assert.equal(projections.size, 1);
assert.equal(historical.size, 1);
pass("Original universe and financial inputs preserved");


const electionUniverse = structuredClone(veteran);

for (let i = 0; i < 8; i++) {
  const id = 1000 + i;

  electionUniverse.players.push({
    ...structuredClone(electionUniverse.players[0]),
    id,
    name: `Depth Player ${i}`,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
  });

  electionUniverse.teams[0].playerIds.push(id);
}

const electionBefore = structuredClone(electionUniverse);

const electionRound =
  runFinanciallyEvaluatedOutrightResolutionRound(
    electionUniverse,
    [valuation],
    projections,
    historical,
    protectedContracts
  );

assert.equal(
  electionRound.summary.electedFreeAgency,
  1
);
assert.equal(electionRound.summary.executionErrors, 0);
pass("AI player elects free agency with financial context");

assert.equal(
  electionRound.universe.players.find(
    player => player.id === 100
  )?.organizationId,
  null
);
pass("AI election removes player from organization");

const electionObligations =
  electionRound.universe.retainedSalaryObligations ?? [];

assert.equal(electionObligations.length, 1);
pass("AI election creates exactly one salary obligation");

assert.equal(
  electionObligations[0].totalRetainedSalaryMillions,
  12
);
assert.equal(
  electionObligations[0].totalForfeitedSalaryMillions,
  0
);
pass("Contract protections carry through AI execution");

assert.equal(
  electionObligations[0].retainedSalaryMillions,
  null
);
assert.equal(
  electionObligations[0].status,
  "requires-review"
);
pass("Annual retained salary remains unresolved");

assert.equal(
  electionRound.universe.teams[0].payrollMillions,
  electionUniverse.teams[0].payrollMillions
);
pass("AI election preserves unresolved payroll balance");

assert.deepEqual(electionUniverse, electionBefore);
pass("AI financial election preserves original universe");


const accountedRound =
  runFinanciallyEvaluatedOutrightResolutionRound(
    electionUniverse,
    [valuation],
    projections,
    historical,
    protectedContracts,
    new Map([[100, 5]])
  );

assert.equal(accountedRound.summary.electedFreeAgency, 1);
assert.equal(accountedRound.summary.executionErrors, 0);
pass("AI election executes with confirmed payroll accounting");

assert.equal(
  accountedRound.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  5
);
pass("Payroll inclusion carries through AI execution");

assert.equal(
  accountedRound.universe.teams[0].payrollMillions,
  electionUniverse.teams[0].payrollMillions
);
pass("AI election avoids premature payroll adjustment");

const scheduledUniverse = {
  ...accountedRound.universe,
  retainedSalaryObligations:
    accountedRound.universe.retainedSalaryObligations!.map(
      obligation => applyRetainedSalarySchedule(
        obligation,
        [
          { season: 2027, retainedSalaryMillions: 4 },
          { season: 2028, retainedSalaryMillions: 4 },
          { season: 2029, retainedSalaryMillions: 4 },
        ]
      )
    ),
};

const reconciled = reconcileTeamRetainedPayroll(
  scheduledUniverse,
  electionUniverse.teams[0].id
);

assert.equal(reconciled.applied, true);

assert.equal(
  reconciled.universe.teams[0].payrollMillions,
  electionUniverse.teams[0].payrollMillions - 1
);
pass("AI election obligation reconciles against team payroll");

const repeatedAccounting = reconcileTeamRetainedPayroll(
  reconciled.universe,
  electionUniverse.teams[0].id
);

assert.equal(repeatedAccounting.applied, false);
assert.equal(repeatedAccounting.ledgerUpdated, false);
pass("AI transaction accounting prevents double counting");

assert.equal(
  electionRound.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  null
);
pass("Missing payroll inclusion remains unknown");

const zeroInclusion =
  runFinanciallyEvaluatedOutrightResolutionRound(
    electionUniverse,
    [valuation],
    projections,
    historical,
    protectedContracts,
    new Map([[100, 0]])
  );

assert.equal(
  zeroInclusion.universe.retainedSalaryObligations![0]
    .payrollIncludedSalaryMillions,
  0
);
pass("Confirmed zero payroll inclusion preserved");

const invalidAccounting =
  runFinanciallyEvaluatedOutrightResolutionRound(
    electionUniverse,
    [valuation],
    projections,
    historical,
    protectedContracts,
    new Map([[100, -1]])
  );

assert.equal(invalidAccounting.summary.executionErrors, 1);
assert.equal(invalidAccounting.summary.executed, 0);
assert.deepEqual(invalidAccounting.universe, electionUniverse);
pass("Invalid payroll accounting prevents election execution");

assert.deepEqual(electionUniverse, electionBefore);
pass("Original universe preserved throughout AI accounting");

console.log("FINANCIALLY EVALUATED OUTRIGHT ROUND TESTS: PASS");
