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


const market = {
  ...structuredClone(completeDynamicLeague),
  currentDate: "2026-11-30",
  contractOffers: [],
};

const beforeMarket = structuredClone(market);

function process(input: GMUniverse) {
  return runDailyFreeAgencyRound(
    input,
    111,
    valuations,
    projections,
    history,
    3
  );
}

const result = process(market);
const offers = result.universe.contractOffers ?? [];

assert.ok(offers.length > 0);
pass("AI organizations independently generate contract offers");

assert.ok(offers.every(o => o.teamId !== 111));
pass("AI cannot generate offers for human organization");

assert.ok(offers.every(
  o => o.playerId === 100 || o.playerId === 104
));
pass("AI offers target available free agents");

assert.ok(offers.every(o =>
  o.years > 0 &&
  Number.isFinite(o.annualSalaryMillions) &&
  o.annualSalaryMillions > 0
));
pass("Generated contracts contain valid financial terms");

assert.ok(offers.every(o =>
  o.createdDate === market.currentDate
));
pass("Generated offers use current franchise date");

const repeated = process(result.universe);

assert.equal(repeated.summary.processed, false);
assert.deepEqual(
  repeated.universe.contractOffers,
  result.universe.contractOffers
);
pass("Repeated processing cannot duplicate daily offers");

const tuesday = process({
  ...market,
  currentDate: "2027-07-20",
});

assert.equal(
  tuesday.universe.contractOffers?.length ?? 0,
  0
);
pass("Unscheduled market day generates no new offers");

const monday = process({
  ...market,
  currentDate: "2027-07-19",
});

assert.ok(
  (monday.universe.contractOffers?.length ?? 0) > 0
);
pass("Scheduled regular-season market generates offers");

assert.deepEqual(market, beforeMarket);
pass("Autonomous offer generation preserves original universe");

console.log("Generated contracts:", offers.length);

console.log(
  "Organizations submitting offers:",
  new Set(offers.map(o => o.teamId)).size
);

console.log("DAILY FREE AGENCY OFFER TESTS: PASS");
