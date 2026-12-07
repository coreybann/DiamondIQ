import { runAILeagueSigningRound } from "../../src/lib/play-gm/runAILeagueSigningRound";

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


const leagueUniverse = structuredClone(readyUniverse);

leagueUniverse.teams.push({
  ...structuredClone(leagueUniverse.teams[0]),
  id: 119,
  name: "Los Angeles Dodgers",
  abbreviation: "LAD",
  payrollMillions: 200,
});

leagueUniverse.players.push({
  ...structuredClone(leagueUniverse.players[0]),
  id: 104,
  name: "Second Test Free Agent",
});

leagueUniverse.freeAgentCandidates!.push({
  ...structuredClone(
    leagueUniverse.freeAgentCandidates![0]
  ),
  playerId: 104,
  name: "Second Test Free Agent",
});

const secondSigning = submitContractOffer(
  {
    ...leagueUniverse,
    currentDate: "2026-11-30",
  },
  104, 119, 3, 22
);

const league = {
  ...secondSigning.universe,
  currentDate: readyUniverse.currentDate,
};
const leagueBefore = structuredClone(league);

const leagueContext = new Map(aiPreferredContext);

leagueContext.set(119, {
  playingTimeScore: 100,
  competitivenessScore: 100,
  familiarityScore: 100,
});

const signingInputs = new Map([
  [100, {
    ...executionInput,
    contextByTeam: leagueContext,
  }],
  [104, {
    ...executionInput,
    playerId: 104,
    contextByTeam: leagueContext,
  }],
]);

const round = runAILeagueSigningRound(
  league,
  111,
  (_, playerId) =>
    signingInputs.get(playerId) ?? null
);

assert.equal(round.playersWithOffers, 2);
assert.equal(round.evaluatedCount, 2);
assert.equal(round.signedCount, 2);
assert.equal(round.teamsCompletingSignings, 2);

console.log("Multiple AI organizations complete signings: PASS");

assert.equal(round.pendingOfferCount, 3);

console.log("Pending offers correctly grouped by player: PASS");

assert.equal(
  round.universe.players.find(
    player => player.id === 100
  )?.organizationId,
  147
);

assert.equal(
  round.universe.players.find(
    player => player.id === 104
  )?.organizationId,
  119
);

console.log("League signings assign correct player ownership: PASS");

assert.equal(
  round.universe.transactions.length,
  league.transactions.length + 2
);

console.log("Multiple signing transactions recorded: PASS");

assert.equal(
  round.universe.contractOffers?.filter(
    offer => offer.status === "pending"
  ).length,
  0
);

console.log("Completed player markets close pending offers: PASS");

assert.deepEqual(
  round.universe.teams.find(
    team => team.id === 111
  ),
  league.teams.find(
    team => team.id === 111
  )
);

console.log("Human-controlled roster and payroll protected: PASS");

const repeated = runAILeagueSigningRound(
  round.universe,
  111,
  (_, playerId) =>
    signingInputs.get(playerId) ?? null
);

assert.equal(repeated.signedCount, 0);
assert.equal(repeated.evaluatedCount, 0);

console.log("Repeated league rounds prevent duplicate signings: PASS");

const missingContext = runAILeagueSigningRound(
  league,
  111,
  () => null
);

assert.equal(missingContext.skippedCount, 2);
assert.equal(missingContext.signedCount, 0);

console.log("Missing player evaluation context handled: PASS");

let observedUpdatedUniverse = false;
let initialContextCalls = 0;

const firstPlayerId =
  round.signingPriorities[0].playerId;

const secondPlayerId =
  round.signingPriorities[1].playerId;

runAILeagueSigningRound(
  league,
  111,
  (currentUniverse, playerId) => {
    if (currentUniverse === league) {
      initialContextCalls++;
    }

    if (playerId === secondPlayerId &&
        currentUniverse !== league) {
      const firstPlayer = currentUniverse.players.find(
        player => player.id === firstPlayerId
      );

      assert.ok(firstPlayer);
      assert.notEqual(firstPlayer.organizationId, null);

      const updatedTeam = currentUniverse.teams.find(
        team => team.id === firstPlayer.organizationId
      )!;

      const originalTeam = league.teams.find(
        team => team.id === firstPlayer.organizationId
      )!;

      assert.ok(
        updatedTeam.payrollMillions >
          originalTeam.payrollMillions
      );

      observedUpdatedUniverse = true;
    }

    return signingInputs.get(playerId) ?? null;
  }
);

assert.ok(initialContextCalls >= 2);
assert.equal(observedUpdatedUniverse, true);

console.log("Subsequent signings receive updated franchise context: PASS");

const sharedTeam = structuredClone(league);

sharedTeam.contractOffers!.find(
  offer => offer.id === secondSigning.offer.id
)!.teamId = 147;

const sharedTeamRoster = sharedTeam.teams.find(
  team => team.id === 147
)!;

for (let i = 0; i < 39; i++) {
  const id = 1000 + i;

  sharedTeam.players.push({
    ...structuredClone(sharedTeam.players[0]),
    id,
    name: `Roster Player ${i + 1}`,
    organizationId: 147,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
  });

  sharedTeamRoster.playerIds.push(id);
}

sharedTeamRoster.payrollMillions = 200;

const sharedBefore = structuredClone(sharedTeam);

const capacityRound = runAILeagueSigningRound(
  sharedTeam,
  111,
  (_, playerId) =>
    signingInputs.get(playerId) ?? null
);

assert.equal(capacityRound.signedCount, 1);
assert.equal(capacityRound.unsignedCount, 1);

assert.match(
  capacityRound.unsigned[0].reason,
  /40-man/i
);

assert.equal(
  capacityRound.universe.players.filter(
    player =>
      player.organizationId === 147 &&
      player.onFortyMan
  ).length,
  40
);

console.log("Sequential signings respect remaining roster capacity: PASS");

const humanRound = runAILeagueSigningRound(
  league,
  147,
  (_, playerId) =>
    signingInputs.get(playerId) ?? null
);

assert.equal(humanRound.signedCount, 1);

assert.equal(
  humanRound.universe.players.find(
    player => player.id === 100
  )?.organizationId,
  null
);

console.log("League cannot automatically sign players for human team: PASS");

assert.throws(() =>
  runAILeagueSigningRound(
    league,
    999,
    () => executionInput
  )
);

console.log("Invalid human-controlled team rejected: PASS");

assert.throws(() =>
  runAILeagueSigningRound(
    league,
    111,
    () => ({
      ...executionInput,
      playerId: 999999,
    })
  )
);

console.log("Mismatched signing context rejected: PASS");

assert.deepEqual(league, leagueBefore);
assert.deepEqual(sharedTeam, sharedBefore);
assert.deepEqual(readyUniverse, readyBefore);

console.log("League signing rounds preserve original universes: PASS");

console.log("\nAI LEAGUE SIGNING ROUND TESTS: PASS");

const financialLeague = structuredClone(league);

financialLeague.contractOffers!.find(
  offer => offer.id === secondSigning.offer.id
)!.teamId = 147;

const financialTeam = financialLeague.teams.find(
  team => team.id === 147
)!;

financialTeam.payrollMillions = 250;

const financialBefore = structuredClone(financialLeague);

const firstSalary = initial.offer.annualSalaryMillions;
const secondSalary = secondSigning.offer.annualSalaryMillions;

const financialRound = runAILeagueSigningRound(
  financialLeague,
  111,
  (_, playerId) =>
    signingInputs.get(playerId) ?? null
);

assert.equal(financialRound.signedCount, 2);
assert.equal(financialRound.teamsCompletingSignings, 1);

console.log("One organization can complete multiple affordable signings: PASS");

const updatedFinancialTeam =
  financialRound.universe.teams.find(
    team => team.id === 147
  )!;

assert.ok(
  Math.abs(
    updatedFinancialTeam.payrollMillions -
    (250 + firstSalary + secondSalary)
  ) < 0.000001
);

console.log("Multiple signings correctly accumulate payroll: PASS");

const firstApproval =
  financialRound.results[0].eligibility?.approval;

const secondApproval =
  financialRound.results[1].eligibility?.approval;

assert.ok(firstApproval);
assert.ok(secondApproval);

assert.ok(
  Math.abs(
    firstApproval.reservedPayrollMillions -
    secondSalary
  ) < 0.000001
);

console.log("First signing accounts for other pending commitments: PASS");

assert.equal(
  secondApproval.reservedPayrollMillions,
  0
);

console.log("Completed signings removed from pending financial commitments: PASS");

assert.ok(
  Math.abs(
    secondApproval.existingPayrollMillions -
    (250 + firstSalary)
  ) < 0.000001
);

console.log("Subsequent signing evaluates updated payroll: PASS");

const restrictedFinancialLeague =
  structuredClone(financialLeague);

restrictedFinancialLeague.teams.find(
  team => team.id === 147
)!.payrollMillions = 400;

const restrictedFinancialBefore =
  structuredClone(restrictedFinancialLeague);

const deniedFinancialRound = runAILeagueSigningRound(
  restrictedFinancialLeague,
  111,
  (_, playerId) => {
    const context = signingInputs.get(playerId);

    return context
      ? {
          ...context,
          projectedWar: 0,
          needScore: 0,
        }
      : null;
  }
);

assert.equal(deniedFinancialRound.signedCount, 0);
assert.equal(deniedFinancialRound.unsignedCount, 2);

assert.ok(
  deniedFinancialRound.results.every(
    result =>
      result.eligibility?.approval?.decision === "denied"
  )
);

console.log("Excessive cumulative financial commitments prevented: PASS");

assert.deepEqual(
  deniedFinancialRound.universe,
  restrictedFinancialBefore
);

console.log("Denied signings preserve payroll and pending offers: PASS");

assert.deepEqual(financialLeague, financialBefore);

console.log("Cumulative financial evaluation preserves original universe: PASS");

console.log("\nCUMULATIVE SIGNING FINANCIAL TESTS: PASS");

assert.equal(round.signingPriorities.length, 2);

console.log("Signing priorities generated for every player: PASS");

assert.ok(
  round.signingPriorities.every(
    entry => entry.readyToSign
  )
);

console.log("Ready-to-sign players correctly identified: PASS");

assert.ok(
  round.signingPriorities[0].priorityScore >=
    round.signingPriorities[1].priorityScore
);

console.log("Players sorted by descending signing priority: PASS");

assert.deepEqual(
  round.results.map(result => result.playerId),
  round.signingPriorities.map(entry => entry.playerId)
);

console.log("Signing execution follows calculated priority order: PASS");

const priorityLeague = structuredClone(league);

const priorityOffer = priorityLeague.contractOffers!.find(
  offer => offer.id === secondSigning.offer.id
)!;

priorityOffer.annualSalaryMillions = 26;
priorityOffer.totalValueMillions =
  priorityOffer.years * 26;

const priorityBefore = structuredClone(priorityLeague);

const priorityRound = runAILeagueSigningRound(
  priorityLeague,
  111,
  (_, playerId) =>
    signingInputs.get(playerId) ?? null
);

assert.equal(
  priorityRound.signingPriorities[0].playerId,
  104
);

assert.equal(
  priorityRound.results[0].playerId,
  104
);

console.log("Higher-priority player evaluated ahead of lower player ID: PASS");

const reversedPriorityLeague =
  structuredClone(priorityLeague);

reversedPriorityLeague.players.reverse();
reversedPriorityLeague.teams.reverse();
reversedPriorityLeague.contractOffers?.reverse();

const reversedPriorityRound = runAILeagueSigningRound(
  reversedPriorityLeague,
  111,
  (_, playerId) =>
    signingInputs.get(playerId) ?? null
);

assert.deepEqual(
  reversedPriorityRound.signingPriorities,
  priorityRound.signingPriorities
);

console.log("Signing priorities independent of universe array order: PASS");

assert.deepEqual(
  reversedPriorityRound.results.map(
    result => result.playerId
  ),
  priorityRound.results.map(
    result => result.playerId
  )
);

console.log("Signing execution order remains deterministic: PASS");

assert.deepEqual(priorityLeague, priorityBefore);
assert.deepEqual(league, leagueBefore);

console.log("Priority-based signing preserves original universe: PASS");

console.log("\nLEAGUE SIGNING PRIORITIES");

console.table(priorityRound.signingPriorities);

console.log("\nLEAGUE SIGNING PRIORITY TESTS: PASS");
