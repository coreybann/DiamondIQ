import { evaluatePlayerContractPreference } from "../../src/lib/play-gm/evaluatePlayerContractPreference";
import { validateContractOffer } from "../../src/lib/play-gm/validateContractOffer";
import { reviseContractOffer } from "../../src/lib/play-gm/reviseContractOffer";
import { resolveHumanFreeAgentOffers } from "../../src/lib/play-gm/resolveHumanFreeAgentOffers";
import { runDailyFreeAgencyRound } from "../../src/lib/play-gm/runDailyFreeAgencyRound";
import { runDynamicAILeagueSigningRound } from "../../src/lib/play-gm/runDynamicAILeagueSigningRound";
import { buildAILeagueSigningInputProvider } from "../../src/lib/play-gm/buildAILeagueSigningInputProvider";
import { evaluateFreeAgentValue } from "../../src/lib/play-gm/evaluateFreeAgentValue";
import type { PlayerWarProjection } from "../../src/lib/play-gm/loadPlayerWarProjections";

import { executeAIPlayerSigning } from "../../src/lib/play-gm/executeAIPlayerSigning";

import { evaluateAISigningEligibility } from "../../src/lib/play-gm/evaluateAISigningEligibility";

import { acceptAndSignFreeAgent } from "../../src/lib/play-gm/acceptAndSignFreeAgent";

import { generateAINegotiationCooldown } from "../../src/lib/play-gm/generateAINegotiationCooldown";
import { runAILeagueNegotiationRound } from "../../src/lib/play-gm/runAILeagueNegotiationRound";
import { negotiateAIContractOffer } from "../../src/lib/play-gm/negotiateAIContractOffer";
import { submitContractOffer } from "../../src/lib/play-gm/submitContractOffer";
import assert from "node:assert/strict";
import { submitRankedAIContractOffer } from "../../src/lib/play-gm/submitRankedAIContractOffer";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe = {
  schemaVersion: 1,
  initializedAt: "2026-11-30T00:00:00Z",
  startingDate: "2026-11-30",
  currentDate: "2026-11-30",
  season: 2027,
  transactions: [],
  contractOffers: [],
  teams: [{
    id: 147,
    name: "New York Yankees",
    abbreviation: "NYY",
    playerIds: [],
    payrollMillions: 290,
    payrollKnown: true,
    ownershipBudget: {
      season: 2027,
      modelVersion: 1,
      historicalBaselineMillions: 300,
      targetPayrollMillions: 303.15,
      flexiblePayrollMillions: 333.46,
      exceptionalPayrollMillions: 363.78,
    },
  }],
  players: [{
    id: 100,
    name: "Test Free Agent",
    age: 28,
    position: "SP",
    organizationId: null,
    rosterStatus: "free-agent",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Free Agent",
  }],
  freeAgentCandidates: [{
    playerId: 100,
    playerName: "Test Free Agent",
    availability: "available",
    evidence: [],
  }],
} as unknown as GMUniverse;

const before = structuredClone(universe);

const target = {
  playerId: 100,
  marketAnnualSalaryMillions: 20,
  marketYears: 3,
  fitScore: 90,
  projectedWar: 5,
  needScore: 95,
};


universe.teams.push({
  ...structuredClone(universe.teams[0]),
  id: 111,
  name: "Boston Red Sox",
  abbreviation: "BOS",
});

const initial = submitRankedAIContractOffer(
  universe, 111, 147, target
);

assert.ok(initial.offer);

const input = {
  marketAnnualSalaryMillions: 20,
  fitScore: 90,
  projectedWar: 5,
  needScore: 95,
};


const competing = submitContractOffer(
  initial.universe, 100, 111, 3, 21
);


const signingUniverse = {
  ...competing.universe,
  currentDate: "2027-01-10",
};

const signingBefore = structuredClone(signingUniverse);



const readyUniverse = {
  ...signingUniverse,
  currentDate: "2027-02-28",
};

const readyBefore = structuredClone(readyUniverse);

const aiPreferredContext = new Map([
  [147, {
    playingTimeScore: 100,
    competitivenessScore: 100,
    familiarityScore: 100,
  }],
  [111, {
    playingTimeScore: 20,
    competitivenessScore: 20,
    familiarityScore: 20,
  }],
]);

const executionInput = {
  playerId: 100,
  marketYears: 3,
  marketAnnualSalaryMillions: 20,
  projectedWar: 5,
  needScore: 95,
  contextByTeam: aiPreferredContext,
};


const dynamicUniverse = structuredClone(readyUniverse);

const mlbTeamIds = [
  108, 109, 110, 111, 112, 113,
  114, 115, 116, 117, 118, 119,
  120, 121, 133, 134, 135, 136,
  137, 138, 139, 140, 141, 142,
  143, 144, 145, 146, 147, 158,
];

for (const teamId of mlbTeamIds) {
  if (dynamicUniverse.teams.some(
    team => team.id === teamId
  )) continue;

  dynamicUniverse.teams.push({
    id: teamId,
    name: `Test Team ${teamId}`,
    abbreviation: `T${teamId}`,
    playerIds: [],
    payrollMillions: 100,
    payrollKnown: true,
  });
}

const secondPlayer = {
  ...dynamicUniverse.players.find(
    player => player.id === 100
  )!,
  id: 104,
  name: "Second Test Free Agent",
};

dynamicUniverse.players.push(secondPlayer);

dynamicUniverse.freeAgentCandidates!.push({
  ...dynamicUniverse.freeAgentCandidates!.find(
    candidate => candidate.playerId === 100
  )!,
  playerId: 104,
  name: secondPlayer.name,
});

const projections = new Map<
  number,
  PlayerWarProjection
>();

const establishedTeam = dynamicUniverse.teams.find(
  team => team.id === 147
)!;

for (let i = 0; i < 20; i++) {
  const playerId = 900000 + i;

  dynamicUniverse.players.push({
    ...secondPlayer,
    id: playerId,
    name: `Established Player ${i + 1}`,
    position: "1B",
    organizationId: 147,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
    salaryMillions: 1,
    salaryType: "simulated",
  });

  establishedTeam.playerIds.push(playerId);

  projections.set(playerId, {
    playerId,
    projectedWar: 1.5,
    season: 2027,
  });
}

const projectionsBefore = structuredClone(projections);

const valuations = [100, 104].map(
  playerId => evaluateFreeAgentValue(
    {
      playerId,
      age: 28,
      position: secondPlayer.position,
      war2025_2026: 8,
    },
    projections
  )
);

const dynamicLeague = structuredClone(dynamicUniverse);

dynamicLeague.teams.find(
  team => team.id === 147
)!.payrollMillions = 100;

const firstMarketContract =
  valuations.find(
    valuation => valuation.playerId === 100
  )!.marketContract;

const secondMarketContract =
  valuations.find(
    valuation => valuation.playerId === 104
  )!.marketContract;

const firstDynamicOffer =
  dynamicLeague.contractOffers!.find(
    offer => offer.id === initial.offer.id
  )!;

firstDynamicOffer.years =
  firstMarketContract.years;

firstDynamicOffer.annualSalaryMillions =
  firstMarketContract.aavMillions;

firstDynamicOffer.totalValueMillions = Number(
  (
    firstDynamicOffer.years *
    firstDynamicOffer.annualSalaryMillions
  ).toFixed(3)
);

const secondOfferResult = submitContractOffer(
  {
    ...dynamicLeague,
    currentDate: "2026-11-30",
  },
  104,
  147,
  secondMarketContract.years,
  secondMarketContract.aavMillions
);

const completeDynamicLeague = {
  ...secondOfferResult.universe,
  currentDate: readyUniverse.currentDate,
};

const completeDynamicBefore =
  structuredClone(completeDynamicLeague);


function pass(label: string) {
  console.log(`${label}: PASS`);
}

const history = new Map([
  [100, 8],
  [104, 8],
]);



const market: GMUniverse = {
  ...structuredClone(completeDynamicLeague),
  contractOffers: [],
  currentDate: "2026-11-30",
};

const beforeOptionMarket = structuredClone(market);

const preferenceInput = {
  playerId: 100,
  age: 28,
  years: 3,
  annualSalaryMillions: 20,
  marketYears: 3,
  marketAnnualSalaryMillions: 20,
  playingTimeScore: 70,
  competitivenessScore: 70,
  familiarityScore: 50,
};

const base = evaluatePlayerContractPreference(
  preferenceInput
);

for (const optionType of [
  "player", "club", "mutual"
] as const) {
  const option = {
    optionType,
    optionSalaryMillions: 20,
  };

  const submitted = submitContractOffer(
    market, 100, 147, 3, 20, option
  );

  assert.deepEqual(submitted.offer.option, option);
  assert.equal(submitted.offer.totalValueMillions, 60);
  pass(`${optionType} option stored with correct base value`);

  const evaluation = evaluatePlayerContractPreference({
    ...preferenceInput,
    option,
  });

  const expectedAdjustment =
    optionType === "player" ? 5 :
    optionType === "mutual" ? 2 : -2;

  assert.equal(
    evaluation.optionPreferenceAdjustment,
    expectedAdjustment
  );

  assert.ok(
    Math.abs(
      evaluation.overallScore -
      base.overallScore -
      expectedAdjustment
    ) < 0.001
  );

  pass(`${optionType} option influences player preference`);

  const revised = reviseContractOffer(
    submitted.universe,
    submitted.offer.id,
    4,
    22
  );

  assert.deepEqual(revised.offer.option, option);
  pass(`${optionType} option preserved during revision`);

  const signed = acceptAndSignFreeAgent(
    submitted.universe,
    submitted.offer.id
  );

  const player = signed.players.find(
    p => p.id === 100
  )!;

  assert.equal(player.organizationId, 147);
  assert.equal(player.contractOption?.optionType, optionType);
  assert.equal(player.contractOption?.optionSalaryMillions, 20);
  assert.equal(player.contractOption?.optionYear, market.season + 3);
  assert.equal(player.contractOption?.status, "pending");
  assert.equal(player.contractOption?.teamId, 147);
  assert.equal(player.contractOption?.playerId, 100);

  pass(`${optionType} option preserved after signing`);

  const originalTeam = market.teams.find(
    t => t.id === 147
  )!;

  const signedTeam = signed.teams.find(
    t => t.id === 147
  )!;

  assert.ok(
    Math.abs(
      signedTeam.payrollMillions -
      originalTeam.payrollMillions -
      20
    ) < 0.001
  );

  pass(`${optionType} option excluded from current payroll`);
}

for (const salary of [-1, 0, 0.79, 101, NaN, Infinity]) {
  assert.equal(
    validateContractOffer(
      market, 100, 147, 3, 20,
      {
        optionType: "player",
        optionSalaryMillions: salary,
      }
    ).valid,
    false
  );
}

pass("Invalid option salaries rejected");

assert.equal(
  validateContractOffer(
    market, 100, 147, 15, 20,
    {
      optionType: "club",
      optionSalaryMillions: 20,
    }
  ).valid,
  false
);

pass("Maximum contract length includes option year");

const standard = submitContractOffer(
  market, 100, 147, 3, 20
);

assert.equal(standard.offer.option, undefined);
assert.equal(standard.offer.totalValueMillions, 60);

const standardSigned = acceptAndSignFreeAgent(
  standard.universe,
  standard.offer.id
);

assert.equal(
  standardSigned.players.find(
    p => p.id === 100
  )!.contractOption,
  undefined
);

pass("Standard contracts remain backward compatible");

assert.deepEqual(market, beforeOptionMarket);
pass("Original universe preserved");

console.log("CONTRACT OPTION TESTS: PASS");
