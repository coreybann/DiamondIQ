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

const original = structuredClone(competing.universe);

const targets = new Map([
  [147, [target]],
  [111, [target]],
]);

function advanceDays(
  source: GMUniverse,
  days: number
): GMUniverse {
  const date = new Date(
    source.currentDate + "T00:00:00.000Z"
  );

  date.setUTCDate(date.getUTCDate() + days);

  return {
    ...source,
    currentDate: date.toISOString().slice(0, 10),
  };
}

const immediate = runAILeagueNegotiationRound(
  competing.universe, 111, targets
);

assert.equal(immediate.revisedCount, 0);
assert.equal(immediate.attemptedCount, 1);
assert.deepEqual(
  immediate.universe.contractOffers,
  competing.universe.contractOffers
);

console.log("Immediate league-wide counteroffers blocked: PASS");

const cooldownDays = generateAINegotiationCooldown(
  147, 100
);

const eligibleUniverse = advanceDays(
  competing.universe,
  cooldownDays
);

const beforeEligible = structuredClone(eligibleUniverse);

const round = runAILeagueNegotiationRound(
  eligibleUniverse, 111, targets
);

assert.equal(round.pendingOfferCount, 1);
assert.equal(round.attemptedCount, 1);
assert.equal(round.revisedCount, 1);
assert.equal(round.teamsRevisingOffers, 1);

console.log("Competitive negotiation round: PASS");

const revisedOffer = round.universe.contractOffers?.find(
  offer => offer.id === initial.offer.id
);

assert.ok(revisedOffer);

assert.equal(
  revisedOffer.lastRevisedDate,
  eligibleUniverse.currentDate
);

assert.equal(
  revisedOffer.createdDate,
  initial.offer.createdDate
);

console.log("League revisions record correct simulated date: PASS");

assert.equal(round.universe.contractOffers?.length, 2);

console.log("Offer count preserved: PASS");

const humanOffer = round.universe.contractOffers?.find(
  offer => offer.id === competing.offer.id
);

assert.deepEqual(humanOffer, competing.offer);

console.log("Human-controlled offer protected: PASS");

const repeated = runAILeagueNegotiationRound(
  round.universe, 111, targets
);

assert.equal(repeated.revisedCount, 0);

console.log("Unnecessary repeated bidding prevented: PASS");

const missing = runAILeagueNegotiationRound(
  competing.universe, 111, new Map()
);

assert.equal(missing.skippedCount, 1);
assert.equal(missing.attemptedCount, 0);

console.log("Missing negotiation targets handled: PASS");

const thirdTeam = structuredClone(competing.universe);

thirdTeam.teams.push({
  ...structuredClone(thirdTeam.teams[0]),
  id: 119,
  name: "Los Angeles Dodgers",
  abbreviation: "LAD",
  payrollMillions: 200,
});

const thirdOffer = submitContractOffer(
  thirdTeam, 100, 119, 3, 20.5
);

const multipleTargets = new Map(targets);
multipleTargets.set(119, [target]);

const maximumCooldown = Math.max(
  generateAINegotiationCooldown(147, 100),
  generateAINegotiationCooldown(119, 100)
);

const multipleEligible = advanceDays(
  thirdOffer.universe,
  maximumCooldown
);

const multiple = runAILeagueNegotiationRound(
  multipleEligible, 111, multipleTargets
);

assert.equal(multiple.pendingOfferCount, 2);
assert.equal(multiple.attemptedCount, 2);
assert.equal(multiple.revisedCount, 2);
assert.equal(multiple.teamsRevisingOffers, 2);
assert.equal(multiple.universe.contractOffers?.length, 3);

console.log("Multiple AI teams negotiate competitively: PASS");

const multipleRepeated = runAILeagueNegotiationRound(
  multiple.universe, 111, multipleTargets
);

assert.equal(multipleRepeated.revisedCount, 0);

assert.deepEqual(
  multipleRepeated.universe.contractOffers,
  multiple.universe.contractOffers
);

console.log("Multiple AI teams respect restarted cooldowns: PASS");


const revisedAIOffers = (
  multiple.universe.contractOffers ?? []
).filter(
  offer => offer.teamId !== 111
);

assert.equal(revisedAIOffers.length, 2);

assert.notEqual(
  revisedAIOffers[0].annualSalaryMillions,
  revisedAIOffers[1].annualSalaryMillions
);

console.log("Competing AI teams produce individualized bids: PASS");

const reversed = structuredClone(multipleEligible);

reversed.teams.reverse();
reversed.contractOffers?.reverse();

const reversedTargets = new Map(
  Array.from(multipleTargets.entries()).reverse()
);

const reversedRound = runAILeagueNegotiationRound(
  reversed, 111, reversedTargets
);

assert.equal(
  reversedRound.revisedCount,
  multiple.revisedCount
);

for (const offer of multiple.universe.contractOffers ?? []) {
  const equivalent = reversedRound.universe.contractOffers
    ?.find(entry => entry.id === offer.id);

  assert.ok(equivalent);

  assert.equal(
    equivalent.annualSalaryMillions,
    offer.annualSalaryMillions
  );

  assert.equal(
    equivalent.totalValueMillions,
    offer.totalValueMillions
  );
}

console.log("Team processing order does not affect bids: PASS");

assert.throws(() =>
  runAILeagueNegotiationRound(
    competing.universe, 999, targets
  )
);

console.log("Invalid human team rejected: PASS");

assert.deepEqual(competing.universe, original);
assert.deepEqual(eligibleUniverse, beforeEligible);

console.log("Original universe unchanged: PASS");

console.log("\nLEAGUE NEGOTIATION ROUND TESTS: PASS");

const preferenceContext = new Map([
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

const preferences = new Map([
  [100, {
    marketYears: 3,
    contextByTeam: preferenceContext,
  }],
]);

const preferredRound = runAILeagueNegotiationRound(
  eligibleUniverse,
  111,
  targets,
  preferences
);

assert.equal(preferredRound.revisedCount, 0);
assert.equal(preferredRound.attemptedCount, 1);
assert.match(
  preferredRound.results[0].reason,
  /already preferred/i
);

console.log("League protects already-preferred AI offers: PASS");

const equalContext = new Map([
  [147, {
    playingTimeScore: 70,
    competitivenessScore: 70,
    familiarityScore: 50,
  }],
  [111, {
    playingTimeScore: 70,
    competitivenessScore: 70,
    familiarityScore: 50,
  }],
]);

const equalPreferences = new Map([
  [100, {
    marketYears: 3,
    contextByTeam: equalContext,
  }],
]);

const preferenceRound = runAILeagueNegotiationRound(
  eligibleUniverse,
  111,
  targets,
  equalPreferences
);

assert.equal(preferenceRound.revisedCount, 1);
assert.ok(
  preferenceRound.results[0].offer.annualSalaryMillions > 21
);

assert.match(
  preferenceRound.results[0].proposal!.reason,
  /preference-based/i
);

console.log("League executes preference-based counteroffers: PASS");

assert.equal(
  preferenceRound.results[0].approval?.decision,
  "approved"
);

assert.ok(
  preferenceRound.results[0].offer.annualSalaryMillions <=
    preferenceRound.results[0].proposal!.maximumAnnualSalaryMillions
);

console.log("League preference bidding respects financial restrictions: PASS");

const preferenceRepeated = runAILeagueNegotiationRound(
  preferenceRound.universe,
  111,
  targets,
  equalPreferences
);

assert.equal(preferenceRepeated.revisedCount, 0);
assert.match(
  preferenceRepeated.results[0].reason,
  /cooldown/i
);

console.log("League preference bidding respects cooldowns: PASS");

assert.deepEqual(
  preferenceRound.universe.contractOffers?.find(
    offer => offer.id === competing.offer.id
  ),
  competing.offer
);

console.log("Human-controlled offer remains protected: PASS");

assert.deepEqual(eligibleUniverse, beforeEligible);

console.log("Preference-based league rounds preserve original universe: PASS");

console.log("\nLEAGUE PREFERENCE NEGOTIATION TESTS: PASS");

const demandLeague = structuredClone(initial.universe);

demandLeague.teams.push({
  ...structuredClone(demandLeague.teams[0]),
  id: 119,
  name: "Los Angeles Dodgers",
  abbreviation: "LAD",
  payrollMillions: 200,
});

demandLeague.players.push({
  ...structuredClone(demandLeague.players[0]),
  id: 104,
  name: "Second Test Free Agent",
});

demandLeague.freeAgentCandidates!.push({
  ...structuredClone(demandLeague.freeAgentCandidates![0]),
  playerId: 104,
  name: "Second Test Free Agent",
});

const secondDemandOffer = submitContractOffer(
  demandLeague, 104, 119, 3, 20
);

const demandEligible = {
  ...secondDemandOffer.universe,
  currentDate: "2027-01-10",
};

const demandOriginal = structuredClone(demandEligible);

const demandTargets = new Map([
  [147, [target]],
  [119, [{ ...target, playerId: 104 }]],
]);

const demandPreferenceContext = new Map([
  [147, {
    playingTimeScore: 75,
    competitivenessScore: 75,
    familiarityScore: 50,
  }],
  [119, {
    playingTimeScore: 75,
    competitivenessScore: 75,
    familiarityScore: 50,
  }],
  [111, {
    playingTimeScore: 75,
    competitivenessScore: 75,
    familiarityScore: 50,
  }],
]);

const demandPreferences = new Map([
  [100, {
    marketYears: 3,
    contextByTeam: demandPreferenceContext,
  }],
  [104, {
    marketYears: 3,
    contextByTeam: demandPreferenceContext,
  }],
]);

const demandRound = runAILeagueNegotiationRound(
  demandEligible,
  111,
  demandTargets,
  demandPreferences
);

console.table(
  demandRound.results.map(result => ({
    playerId: result.offer.playerId,
    teamId: result.offer.teamId,
    revised: result.revised,
    years: result.offer.years,
    aav: result.offer.annualSalaryMillions,
    reason: result.reason,
  }))
);

assert.equal(demandRound.attemptedCount, 2);
assert.equal(demandRound.revisedCount, 2);
assert.equal(demandRound.teamsRevisingOffers, 2);

console.log("Multiple AI teams respond to player demands: PASS");

assert.ok(
  demandRound.results.every(
    result => /player-requested/i.test(result.reason)
  )
);

console.log("League executes player-driven negotiation pathway: PASS");

assert.equal(
  demandEligible.contractOffers?.length,
  2
);

assert.equal(
  demandRound.universe.contractOffers?.length,
  2
);

console.log("League negotiates without competing organizations: PASS");

assert.ok(
  demandRound.results.every(
    result => result.approval?.decision === "approved"
  )
);

console.log("Independent ownership approvals enforced: PASS");

assert.ok(
  demandRound.results.every(
    result =>
      result.offer.lastRevisedDate ===
      demandEligible.currentDate
  )
);

console.log("League player-driven revision dates recorded: PASS");

const demandRepeat = runAILeagueNegotiationRound(
  demandRound.universe,
  111,
  demandTargets,
  demandPreferences
);

assert.equal(demandRepeat.revisedCount, 0);

assert.deepEqual(
  demandRepeat.universe.contractOffers,
  demandRound.universe.contractOffers
);

console.log("League player-driven cooldowns enforced: PASS");

const restrictedLeague = structuredClone(demandEligible);

restrictedLeague.teams.find(
  team => team.id === 147
)!.payrollMillions = 400;

const restrictedTargets = new Map(demandTargets);

restrictedTargets.set(147, [{
  ...target,
  projectedWar: 0,
  needScore: 0,
}]);

const restrictedRound = runAILeagueNegotiationRound(
  restrictedLeague,
  111,
  restrictedTargets,
  demandPreferences
);

assert.equal(restrictedRound.revisedCount, 1);

assert.deepEqual(
  restrictedRound.universe.contractOffers?.find(
    offer => offer.id === initial.offer.id
  ),
  initial.offer
);

console.log("Ownership denial does not block other organizations: PASS");

const humanDemandRound = runAILeagueNegotiationRound(
  demandEligible,
  147,
  demandTargets,
  demandPreferences
);

assert.equal(humanDemandRound.attemptedCount, 1);

assert.deepEqual(
  humanDemandRound.universe.contractOffers?.find(
    offer => offer.id === initial.offer.id
  ),
  initial.offer
);

console.log("Human-controlled player demand negotiations protected: PASS");

assert.deepEqual(demandEligible, demandOriginal);

console.log("Player-driven league rounds preserve original universe: PASS");

console.log("\nLEAGUE PLAYER DEMAND NEGOTIATION TESTS: PASS");
