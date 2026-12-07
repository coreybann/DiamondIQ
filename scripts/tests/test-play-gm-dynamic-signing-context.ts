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

const dynamicBefore = structuredClone(dynamicUniverse);
const valuationsBefore = structuredClone(valuations);

const provider = buildAILeagueSigningInputProvider(
  valuations,
  projections
);

const firstContext = provider(
  dynamicUniverse,
  100
);

assert.ok(firstContext);
assert.equal(firstContext.playerId, 100);
assert.equal(firstContext.projectedWar, 4);

console.log("Dynamic signing context generated: PASS");

assert.equal(firstContext.contextByTeam.size, 30);
assert.equal(firstContext.needScoreByTeam?.size, 30);

console.log("Signing context covers all 30 organizations: PASS");

assert.ok(
  Array.from(
    firstContext.needScoreByTeam!.values()
  ).every(score => score >= 0 && score <= 100)
);

console.log("Organizational need scores remain within valid limits: PASS");

const secondBefore = provider(
  dynamicUniverse,
  104
);

assert.ok(secondBefore);

const signedUniverse = acceptAndSignFreeAgent(
  dynamicUniverse,
  initial.offer.id
);

const secondAfter = provider(
  signedUniverse,
  104
);

assert.ok(secondAfter);

assert.ok(
  secondAfter.needScoreByTeam!.get(147)! <
    secondBefore.needScoreByTeam!.get(147)!
);

console.log("Organizational need decreases after filling position: PASS");

assert.ok(
  secondAfter.contextByTeam.get(147)!.playingTimeScore <
    secondBefore.contextByTeam.get(147)!.playingTimeScore
);

console.log("New signings affect future playing time opportunities: PASS");

console.log("Competitiveness before:",
  secondBefore.contextByTeam.get(147)!.competitivenessScore
);

console.log("Competitiveness after:",
  secondAfter.contextByTeam.get(147)!.competitivenessScore
);

assert.ok(
  secondAfter.contextByTeam.get(147)!.competitivenessScore >
    secondBefore.contextByTeam.get(147)!.competitivenessScore
);

console.log("Newly signed players improve projected competitiveness: PASS");

assert.equal(
  secondAfter.needScoreByTeam!.get(111),
  secondBefore.needScoreByTeam!.get(111)
);

assert.deepEqual(
  secondAfter.contextByTeam.get(111),
  secondBefore.contextByTeam.get(111)
);

console.log("Unrelated organizations remain unaffected: PASS");

assert.equal(
  provider(signedUniverse, 100),
  null
);

console.log("Already signed players excluded from signing context: PASS");

assert.equal(
  provider(dynamicUniverse, 999999),
  null
);

console.log("Missing player valuations handled: PASS");

assert.throws(() =>
  buildAILeagueSigningInputProvider(
    [valuations[0], valuations[0]],
    projections
  )
);

console.log("Duplicate player valuations rejected: PASS");

assert.deepEqual(projections, projectionsBefore);
assert.deepEqual(valuations, valuationsBefore);

console.log("Original projection and valuation inputs preserved: PASS");

assert.deepEqual(dynamicUniverse, dynamicBefore);

console.log("Dynamic signing context preserves original universe: PASS");

console.log("\nDYNAMIC SIGNING CONTEXT COMPARISON");

console.table([
  {
    scenario: "Before signing",
    need: secondBefore.needScoreByTeam!.get(147),
    playingTime:
      secondBefore.contextByTeam.get(147)!.playingTimeScore,
    competitiveness:
      secondBefore.contextByTeam.get(147)!.competitivenessScore,
  },
  {
    scenario: "After signing",
    need: secondAfter.needScoreByTeam!.get(147),
    playingTime:
      secondAfter.contextByTeam.get(147)!.playingTimeScore,
    competitiveness:
      secondAfter.contextByTeam.get(147)!.competitivenessScore,
  },
]);

console.log("\nDYNAMIC SIGNING CONTEXT TESTS: PASS");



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

const dynamicRound = runDynamicAILeagueSigningRound(
  completeDynamicLeague,
  111,
  valuations,
  projections
);

assert.equal(dynamicRound.playersWithOffers, 2);
assert.equal(dynamicRound.evaluatedCount, 2);

console.log("Dynamic league evaluates multiple free agents: PASS");

assert.equal(dynamicRound.signingPriorities.length, 2);

console.log("Dynamic league calculates signing priorities: PASS");

console.log("\nDYNAMIC SIGNING DIAGNOSTICS");

console.table(
  valuations.map(valuation => ({
    playerId: valuation.playerId,
    projectedWar: valuation.projectedWar,
    marketYears: valuation.marketContract.years,
    marketAAV: valuation.marketContract.aavMillions,
  }))
);

console.table(
  dynamicRound.results.map(result => ({
    playerId: result.playerId,
    preferredTeam: result.preferredOffer?.teamId,
    offeredYears: result.preferredOffer?.years,
    offeredAAV: result.preferredOffer?.annualSalaryMillions,
    preferenceScore: result.decision.preferredOfferScore,
    acceptanceThreshold:
      result.decision.thresholds.acceptanceScore,
    decision: result.decision.decision,
    ownership: result.eligibility?.approval?.decision,
    reason: result.reason,
  }))
);

assert.ok(dynamicRound.signedCount >= 1);

console.log("Dynamic signing engine completes eligible signings: PASS");

assert.equal(
  dynamicRound.universe.transactions.length,
  completeDynamicLeague.transactions.length +
    dynamicRound.signedCount
);

console.log("Dynamic signings correctly record transactions: PASS");

for (const result of dynamicRound.signed) {
  const signedPlayer = dynamicRound.universe.players.find(
    player => player.id === result.playerId
  )!;

  assert.equal(signedPlayer.organizationId, 147);
  assert.equal(signedPlayer.onFortyMan, true);

  assert.equal(
    provider(dynamicRound.universe, result.playerId),
    null
  );
}

console.log("Completed dynamic signings update player ownership and eligibility: PASS");

const finalTeam = dynamicRound.universe.teams.find(
  team => team.id === 147
)!;

const signedSalary = dynamicRound.signed.reduce(
  (sum, result) =>
    sum + result.preferredOffer!.annualSalaryMillions,
  0
);

assert.ok(
  Math.abs(
    finalTeam.payrollMillions -
      (100 + signedSalary)
  ) < 0.000001
);

console.log("Dynamic signings correctly update organizational payroll: PASS");

assert.deepEqual(
  dynamicRound.universe.teams.find(
    team => team.id === 111
  ),
  completeDynamicLeague.teams.find(
    team => team.id === 111
  )
);

console.log("Human-controlled organization remains protected: PASS");

assert.deepEqual(
  completeDynamicLeague,
  completeDynamicBefore
);

assert.deepEqual(projections, projectionsBefore);
assert.deepEqual(valuations, valuationsBefore);

console.log("Dynamic league preserves original inputs: PASS");

console.log("\nDYNAMIC LEAGUE SIGNING RESULTS");

console.table(
  dynamicRound.results.map(result => ({
    playerId: result.playerId,
    preferredTeam: result.preferredOffer?.teamId,
    decision: result.decision.decision,
    signed: result.signed,
    reason: result.reason,
  }))
);

console.log("\nDYNAMIC LEAGUE SIGNING TESTS: PASS");

assert.equal(dynamicRound.signedCount, 2);

const firstDynamicSigning = dynamicRound.results[0];
const secondDynamicSigning = dynamicRound.results[1];

const secondPlayerId = secondDynamicSigning.playerId;

const initialSecondContext = provider(
  completeDynamicLeague,
  secondPlayerId
)!;

const updatedSecondContext = provider(
  firstDynamicSigning.universe,
  secondPlayerId
)!;

assert.ok(
  updatedSecondContext.needScoreByTeam!.get(147)! <
    initialSecondContext.needScoreByTeam!.get(147)!
);

console.log("Sequential signing reduces subsequent organizational need: PASS");

assert.ok(
  updatedSecondContext.contextByTeam.get(147)!.playingTimeScore <
    initialSecondContext.contextByTeam.get(147)!.playingTimeScore
);

console.log("Sequential signing reduces subsequent playing time opportunity: PASS");

assert.ok(
  updatedSecondContext.contextByTeam.get(147)!.competitivenessScore >
    initialSecondContext.contextByTeam.get(147)!.competitivenessScore
);

console.log("Sequential signing improves organizational competitiveness: PASS");

const { evaluatePlayerSigningPriority } =
  require("../../src/lib/play-gm/evaluatePlayerSigningPriority");

const initialSecondEvaluation =
  evaluatePlayerSigningPriority(
    completeDynamicLeague,
    initialSecondContext
  );

const updatedSecondEvaluation =
  evaluatePlayerSigningPriority(
    firstDynamicSigning.universe,
    updatedSecondContext
  );

assert.notEqual(
  initialSecondEvaluation.decision.preferredOfferScore,
  updatedSecondEvaluation.decision.preferredOfferScore
);

console.log("Completed signing changes subsequent contract preference: PASS");

assert.equal(
  secondDynamicSigning.decision.preferredOfferScore,
  updatedSecondEvaluation.decision.preferredOfferScore
);

console.log("Signing execution uses updated player contract preference: PASS");

assert.equal(
  secondDynamicSigning.eligibility?.approval?.existingPayrollMillions,
  firstDynamicSigning.universe.teams.find(
    team => team.id === 147
  )!.payrollMillions
);

console.log("Sequential ownership approval uses updated payroll: PASS");

assert.equal(
  secondDynamicSigning.eligibility?.approval?.reservedPayrollMillions,
  0
);

console.log("Completed contracts excluded from remaining pending commitments: PASS");

assert.deepEqual(
  completeDynamicLeague,
  completeDynamicBefore
);

console.log("Sequential signing evaluations preserve original universe: PASS");

console.log("\nSEQUENTIAL SIGNING CONTEXT");

console.table([
  {
    scenario: "Before first signing",
    need: initialSecondContext.needScoreByTeam!.get(147),
    playingTime:
      initialSecondContext.contextByTeam.get(147)!.playingTimeScore,
    competitiveness:
      initialSecondContext.contextByTeam.get(147)!.competitivenessScore,
    preference:
      initialSecondEvaluation.decision.preferredOfferScore,
  },
  {
    scenario: "After first signing",
    need: updatedSecondContext.needScoreByTeam!.get(147),
    playingTime:
      updatedSecondContext.contextByTeam.get(147)!.playingTimeScore,
    competitiveness:
      updatedSecondContext.contextByTeam.get(147)!.competitivenessScore,
    preference:
      updatedSecondEvaluation.decision.preferredOfferScore,
  },
]);

console.log("\nSEQUENTIAL SIGNING CONTEXT TESTS: PASS");
