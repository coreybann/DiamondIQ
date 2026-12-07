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

const signed = acceptAndSignFreeAgent(
  signingUniverse,
  initial.offer.id
);

const accepted = signed.contractOffers?.find(
  offer => offer.id === initial.offer.id
);

assert.equal(accepted?.status, "accepted");
assert.equal(
  accepted?.resolvedDate,
  signingUniverse.currentDate
);

console.log("Selected contract successfully accepted: PASS");

const rejected = signed.contractOffers?.find(
  offer => offer.id === competing.offer.id
);

assert.equal(rejected?.status, "rejected");
assert.equal(
  rejected?.resolvedDate,
  signingUniverse.currentDate
);

console.log("Competing contract offers automatically rejected: PASS");

const player = signed.players.find(
  entry => entry.id === 100
);

assert.ok(player);
assert.equal(player.organizationId, 147);

console.log("Player assigned to correct organization: PASS");

assert.equal(player.rosterStatus, "40-man");
assert.equal(player.onFortyMan, true);
assert.equal(player.onActiveRoster, false);

console.log("Player roster status correctly updated: PASS");

assert.equal(
  player.salaryMillions,
  initial.offer.annualSalaryMillions
);

assert.equal(player.salaryType, "simulated");

assert.equal(
  player.contractStatus,
  `${initial.offer.years} years / $${initial.offer.totalValueMillions}M`
);

console.log("Accepted contract terms correctly applied: PASS");

const signingTeam = signed.teams.find(
  team => team.id === 147
);

const previousTeam = signingUniverse.teams.find(
  team => team.id === 147
);

assert.ok(signingTeam);
assert.ok(previousTeam);

assert.equal(
  signingTeam.playerIds.filter(id => id === 100).length,
  1
);

console.log("Organization roster membership updated: PASS");

assert.ok(
  Math.abs(
    signingTeam.payrollMillions -
    previousTeam.payrollMillions -
    initial.offer.annualSalaryMillions
  ) < 0.000001
);

console.log("Signing team payroll correctly updated: PASS");

assert.deepEqual(
  signed.teams.find(team => team.id === 111),
  signingUniverse.teams.find(team => team.id === 111)
);

console.log("Competing organization payroll and roster unchanged: PASS");

assert.equal(
  signed.freeAgentCandidates?.find(
    candidate => candidate.playerId === 100
  )?.availability,
  "under-contract"
);

console.log("Free agent removed from available market: PASS");

assert.equal(
  signed.transactions.length,
  signingUniverse.transactions.length + 1
);

const transaction = signed.transactions.at(-1);

assert.equal(transaction?.type, "signing");
assert.equal(transaction?.date, signingUniverse.currentDate);
assert.deepEqual(transaction?.teamIds, [147]);
assert.deepEqual(transaction?.playerIds, [100]);

console.log("Signing transaction correctly recorded: PASS");

assert.throws(() =>
  acceptAndSignFreeAgent(signed, initial.offer.id)
);

console.log("Duplicate signing prevented: PASS");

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

const fullRosterBefore = structuredClone(fullRoster);

assert.throws(
  () => acceptAndSignFreeAgent(
    fullRoster,
    initial.offer.id
  ),
  /40-man roster spot/i
);

console.log("Signing blocked when 40-man roster is full: PASS");

assert.deepEqual(fullRoster, fullRosterBefore);

assert.ok(
  fullRoster.contractOffers?.every(
    offer => offer.status === "pending"
  )
);

console.log("Failed signing preserves all pending offers: PASS");

const unavailable = structuredClone(signingUniverse);

unavailable.freeAgentCandidates![0].availability =
  "under-contract";

const unavailableBefore = structuredClone(unavailable);

assert.throws(
  () => acceptAndSignFreeAgent(
    unavailable,
    initial.offer.id
  ),
  /availability/i
);

assert.deepEqual(unavailable, unavailableBefore);

console.log("Unavailable player signing prevented without mutation: PASS");

assert.throws(() =>
  acceptAndSignFreeAgent(signingUniverse, "missing-offer")
);

assert.throws(() =>
  acceptAndSignFreeAgent(signingUniverse, "")
);

console.log("Invalid contract offer IDs rejected: PASS");

assert.deepEqual(signingUniverse, signingBefore);

console.log("Original franchise universe unchanged: PASS");

console.log("\nATOMIC CONTRACT ACCEPTANCE AND SIGNING TESTS: PASS");
