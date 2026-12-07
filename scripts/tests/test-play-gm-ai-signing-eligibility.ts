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


const signingInput = {
  projectedWar: 5,
  needScore: 95,
};

const eligible = evaluateAISigningEligibility(
  signingUniverse,
  111,
  initial.offer.id,
  signingInput
);

assert.equal(eligible.canSign, true);
assert.equal(eligible.approval?.decision, "approved");

console.log("Eligible AI signing receives final approval: PASS");

assert.equal(eligible.fortyManCount, 0);
assert.equal(eligible.availableRosterSpots, 40);

console.log("Available roster capacity correctly calculated: PASS");

const human = evaluateAISigningEligibility(
  signingUniverse,
  111,
  competing.offer.id,
  signingInput
);

assert.equal(human.canSign, false);
assert.match(human.reason, /human-controlled/i);

console.log("Human-controlled signings protected: PASS");

const expensive = structuredClone(signingUniverse);

expensive.teams.find(
  team => team.id === 147
)!.payrollMillions = 400;

const denied = evaluateAISigningEligibility(
  expensive,
  111,
  initial.offer.id,
  {
    projectedWar: 0,
    needScore: 0,
  }
);

assert.equal(denied.canSign, false);
assert.equal(denied.approval?.decision, "denied");

console.log("Changed financial conditions trigger ownership denial: PASS");

const fullRoster = structuredClone(signingUniverse);

const fullTeam = fullRoster.teams.find(
  team => team.id === 147
)!;

for (let i = 0; i < 40; i++) {
  const id = 1000 + i;

  fullRoster.players.push({
    ...structuredClone(fullRoster.players[0]),
    id,
    name: `Roster Player ${i + 1}`,
    organizationId: 147,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
  });

  fullTeam.playerIds.push(id);
}

const full = evaluateAISigningEligibility(
  fullRoster,
  111,
  initial.offer.id,
  signingInput
);

assert.equal(full.canSign, false);
assert.equal(full.fortyManCount, 40);
assert.equal(full.availableRosterSpots, 0);
assert.match(full.reason, /40-man/i);

console.log("Full 40-man roster prevents AI signing: PASS");

const oneSpot = structuredClone(fullRoster);

oneSpot.players.find(
  player => player.id === 1000
)!.onFortyMan = false;

oneSpot.players.find(
  player => player.id === 1000
)!.rosterStatus = "minor-league";

const availableSpot = evaluateAISigningEligibility(
  oneSpot,
  111,
  initial.offer.id,
  signingInput
);

assert.equal(availableSpot.canSign, true);
assert.equal(availableSpot.availableRosterSpots, 1);

console.log("Signing permitted when one roster spot remains: PASS");

const unavailable = structuredClone(signingUniverse);

unavailable.freeAgentCandidates![0].availability =
  "under-contract";

const unavailableResult = evaluateAISigningEligibility(
  unavailable,
  111,
  initial.offer.id,
  signingInput
);

assert.equal(unavailableResult.canSign, false);

console.log("Changed player availability prevents signing: PASS");

const rejected = structuredClone(signingUniverse);

rejected.contractOffers!.find(
  offer => offer.id === initial.offer.id
)!.status = "rejected";

const rejectedResult = evaluateAISigningEligibility(
  rejected,
  111,
  initial.offer.id,
  signingInput
);

assert.equal(rejectedResult.canSign, false);
assert.match(rejectedResult.reason, /not pending/i);

console.log("Resolved contract offers cannot become AI signings: PASS");

const acceptedCompetitor = structuredClone(signingUniverse);

acceptedCompetitor.contractOffers!.find(
  offer => offer.id === competing.offer.id
)!.status = "accepted";

const duplicateAcceptance = evaluateAISigningEligibility(
  acceptedCompetitor,
  111,
  initial.offer.id,
  signingInput
);

assert.equal(duplicateAcceptance.canSign, false);
assert.match(duplicateAcceptance.reason, /already.*accepted/i);

console.log("Multiple accepted contracts prevented: PASS");

const invalidTerms = structuredClone(signingUniverse);

invalidTerms.contractOffers!.find(
  offer => offer.id === initial.offer.id
)!.years = 0;

assert.equal(
  evaluateAISigningEligibility(
    invalidTerms,
    111,
    initial.offer.id,
    signingInput
  ).canSign,
  false
);

console.log("Invalid contract terms prevent AI signing: PASS");

const invalidTotal = structuredClone(signingUniverse);

invalidTotal.contractOffers!.find(
  offer => offer.id === initial.offer.id
)!.totalValueMillions = 999;

assert.equal(
  evaluateAISigningEligibility(
    invalidTotal,
    111,
    initial.offer.id,
    signingInput
  ).canSign,
  false
);

console.log("Inconsistent contract total value rejected: PASS");

assert.throws(() =>
  evaluateAISigningEligibility(
    signingUniverse,
    999,
    initial.offer.id,
    signingInput
  )
);

console.log("Invalid human-controlled team rejected: PASS");

assert.throws(() =>
  evaluateAISigningEligibility(
    signingUniverse,
    111,
    "missing-offer",
    signingInput
  )
);

console.log("Missing contract offer rejected: PASS");

assert.throws(() =>
  evaluateAISigningEligibility(
    signingUniverse,
    111,
    initial.offer.id,
    {
      projectedWar: NaN,
      needScore: 95,
    }
  )
);

assert.throws(() =>
  evaluateAISigningEligibility(
    signingUniverse,
    111,
    initial.offer.id,
    {
      projectedWar: 5,
      needScore: 101,
    }
  )
);

console.log("Invalid signing evaluation inputs rejected: PASS");

assert.deepEqual(signingUniverse, signingBefore);

console.log("Final signing evaluation preserves original universe: PASS");

console.log("\nAI SIGNING ELIGIBILITY TESTS: PASS");
