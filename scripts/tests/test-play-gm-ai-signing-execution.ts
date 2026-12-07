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

const executed = executeAIPlayerSigning(
  readyUniverse,
  111,
  executionInput
);

assert.equal(executed.signed, true, executed.reason);
assert.equal(executed.decision.decision, "accept");
assert.equal(executed.preferredOffer?.teamId, 147);

console.log("Preferred AI contract successfully accepted and signed: PASS");

assert.equal(
  executed.eligibility?.approval?.decision,
  "approved"
);

console.log("Automated signing requires final ownership approval: PASS");

assert.equal(
  executed.universe.players.find(
    player => player.id === 100
  )?.organizationId,
  147
);

console.log("Automated signing assigns player to correct organization: PASS");

assert.equal(
  executed.universe.contractOffers?.find(
    offer => offer.id === initial.offer.id
  )?.status,
  "accepted"
);

assert.equal(
  executed.universe.contractOffers?.find(
    offer => offer.id === competing.offer.id
  )?.status,
  "rejected"
);

console.log("Automated signing resolves competing contract offers: PASS");

assert.equal(
  executed.universe.transactions.length,
  readyUniverse.transactions.length + 1
);

console.log("Automated signing records franchise transaction: PASS");

const early = executeAIPlayerSigning(
  competing.universe,
  111,
  executionInput
);

assert.equal(early.signed, false);
assert.equal(early.decision.decision, "wait");

assert.deepEqual(
  early.universe,
  competing.universe
);

console.log("Players cannot sign before negotiation window opens: PASS");

const humanPreferredContext = new Map([
  [147, {
    playingTimeScore: 20,
    competitivenessScore: 20,
    familiarityScore: 20,
  }],
  [111, {
    playingTimeScore: 100,
    competitivenessScore: 100,
    familiarityScore: 100,
  }],
]);

const humanPreferred = executeAIPlayerSigning(
  readyUniverse,
  111,
  {
    ...executionInput,
    contextByTeam: humanPreferredContext,
  }
);

assert.equal(humanPreferred.signed, false);
assert.equal(humanPreferred.decision.decision, "accept");
assert.equal(humanPreferred.preferredOffer?.teamId, 111);
assert.match(humanPreferred.reason, /manual signing/i);
assert.deepEqual(humanPreferred.universe, readyUniverse);

console.log("Human-preferred contracts require manual approval: PASS");

const restricted = structuredClone(readyUniverse);

restricted.teams.find(
  team => team.id === 147
)!.payrollMillions = 400;

const restrictedBefore = structuredClone(restricted);

const denied = executeAIPlayerSigning(
  restricted,
  111,
  {
    ...executionInput,
    projectedWar: 0,
    needScore: 0,
  }
);

assert.equal(denied.signed, false);
assert.equal(denied.decision.decision, "accept");
assert.equal(
  denied.eligibility?.approval?.decision,
  "denied"
);

assert.deepEqual(denied.universe, restrictedBefore);

console.log("Player acceptance cannot override ownership denial: PASS");

const fullRoster = structuredClone(readyUniverse);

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

const fullBefore = structuredClone(fullRoster);

const blocked = executeAIPlayerSigning(
  fullRoster,
  111,
  executionInput
);

assert.equal(blocked.signed, false);
assert.match(blocked.reason, /40-man/i);
assert.deepEqual(blocked.universe, fullBefore);

console.log("Player acceptance cannot override roster limits: PASS");

const noOffers = {
  ...readyUniverse,
  contractOffers: [],
};

const noOfferResult = executeAIPlayerSigning(
  noOffers,
  111,
  executionInput
);

assert.equal(noOfferResult.signed, false);
assert.equal(noOfferResult.preferredOffer, null);

console.log("Players without pending offers remain unsigned: PASS");

const duplicate = executeAIPlayerSigning(
  executed.universe,
  111,
  executionInput
);

assert.equal(duplicate.signed, false);

assert.equal(
  duplicate.universe.transactions.length,
  executed.universe.transactions.length
);

console.log("Duplicate automated signings prevented: PASS");

assert.throws(() =>
  executeAIPlayerSigning(
    readyUniverse,
    999,
    executionInput
  )
);

console.log("Invalid human-controlled team rejected: PASS");

assert.throws(() =>
  executeAIPlayerSigning(
    readyUniverse,
    111,
    {
      ...executionInput,
      playerId: 999999,
    }
  )
);

console.log("Invalid free agent player rejected: PASS");

assert.deepEqual(readyUniverse, readyBefore);
assert.deepEqual(signingUniverse, signingBefore);

console.log("Automated signing preserves original franchise universe: PASS");

console.log("\nAI SIGNING EXECUTION TESTS: PASS");

const teamNeedsUniverse = structuredClone(readyUniverse);

teamNeedsUniverse.teams.find(
  team => team.id === 147
)!.payrollMillions = 290;

const teamNeedsBefore = structuredClone(teamNeedsUniverse);

const highNeedSigning = executeAIPlayerSigning(
  teamNeedsUniverse,
  111,
  {
    ...executionInput,
    projectedWar: 2,
    needScore: 0,
    needScoreByTeam: new Map([
      [147, 100],
      [111, 0],
    ]),
  }
);

assert.equal(highNeedSigning.signed, true);
assert.equal(
  highNeedSigning.eligibility?.approval?.decision,
  "approved"
);

console.log("High organizational need supports ownership approval: PASS");

const lowNeedSigning = executeAIPlayerSigning(
  teamNeedsUniverse,
  111,
  {
    ...executionInput,
    projectedWar: 2,
    needScore: 100,
    needScoreByTeam: new Map([
      [147, 0],
      [111, 100],
    ]),
  }
);

assert.equal(lowNeedSigning.signed, false);
assert.equal(
  lowNeedSigning.eligibility?.approval?.decision,
  "denied"
);

console.log("Low organizational need prevents unnecessary spending: PASS");

const fallbackNeedSigning = executeAIPlayerSigning(
  teamNeedsUniverse,
  111,
  {
    ...executionInput,
    projectedWar: 2,
    needScore: 100,
    needScoreByTeam: new Map([
      [111, 0],
    ]),
  }
);

assert.equal(fallbackNeedSigning.signed, true);

console.log("Missing team-specific need uses fallback score: PASS");

const invalidNeedSigning = {
  ...executionInput,
  needScoreByTeam: new Map([
    [147, 101],
  ]),
};

assert.throws(() =>
  executeAIPlayerSigning(
    teamNeedsUniverse,
    111,
    invalidNeedSigning
  )
);

console.log("Invalid organizational need score rejected: PASS");

assert.deepEqual(
  lowNeedSigning.universe,
  teamNeedsBefore
);

console.log("Denied organizational spending preserves universe: PASS");

assert.deepEqual(
  teamNeedsUniverse,
  teamNeedsBefore
);

console.log("Team-specific signing evaluation preserves original universe: PASS");

console.log("\nTEAM-SPECIFIC SIGNING NEED TESTS: PASS");
