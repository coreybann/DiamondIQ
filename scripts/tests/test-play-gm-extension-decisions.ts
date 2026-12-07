import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  runDailyGameSimulation,
} from "../../src/lib/play-gm/runDailyGameSimulation";

function pass(label: string) {
  console.log(label + ": PASS");
}

const positions = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
  "C", "OF", "SS", "1B",
  "SP", "SP", "SP", "SP", "SP",
  "RP", "RP", "RP", "RP",
  "RP", "RP", "RP", "CP",
];

const players: GMPlayer[] = [];
const teams: GMTeam[] = [];

for (let teamId = 1; teamId <= 30; teamId++) {
  const roster = positions.map(
    (position, i): GMPlayer => ({
      id: teamId * 100 + i + 1,
      name: "Player " + teamId + "-" + i,
      age: 27,
      position,
      bats: "R",
      throws: "R",
      organizationId: teamId,
      rosterStatus: "active",
      onFortyMan: true,
      onActiveRoster: true,
      salaryMillions: 1,
      salaryType: "simulated",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
    })
  );

  players.push(...roster);

  teams.push({
    id: teamId,
    name: "Team " + teamId,
    abbreviation: "T" + teamId,
    playerIds: roster.map(player => player.id),
    payrollMillions: 100,
    payrollKnown: true,
  });
}

function makeGame(
  id: string,
  homeTeamId: number,
  awayTeamId: number,
  date = "2027-03-25",
  gameNumber = 1
): GMScheduledGame {
  return {
    id,
    season: 2027,
    date,
    gameType: "regular-season",
    homeTeamId,
    awayTeamId,
    status: "scheduled",
    gameNumber,
    scheduledInnings: 9,
    source: "simulated",
    result: null,
  };
}

const games = Array.from(
  { length: 15 },
  (_, i) => makeGame(
    "opening-day-" + i,
    i * 2 + 1,
    i * 2 + 2
  )
);

games.push(
  makeGame("next-day", 1, 2, "2027-03-26")
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-03-25",
  season: 2027,
  teams,
  players,
  transactions: [],
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games,
    lastSimulatedDate: null,
  },
};

const profiles: GMLeaguePerformanceProfiles = {
  sourceSeason: 2026,
  hitting: new Map(),
  pitching: new Map(),
};


import {
  evaluateContractExtensionEligibility,
} from "../../src/lib/play-gm/evaluateContractExtensionEligibility";

const extensionWorld = structuredClone(universe);
const extensionPlayer = extensionWorld.players[0];
const extensionPlayerId = extensionPlayer.id;
const extensionTeamId = extensionPlayer.organizationId!;

extensionPlayer.onFortyMan = true;
extensionPlayer.onActiveRoster = true;
extensionPlayer.rosterStatus = "active";


import {
  getEarliestExtensionStartSeason,
  validateContractExtensionOffer,
  type GMContractExtensionProposal,
} from "../../src/lib/play-gm/validateContractExtensionOffer";

const offerWorld = structuredClone(extensionWorld);

delete offerWorld.players[0].contractTerms;
delete offerWorld.players[0].contractOption;
offerWorld.contractExtensionOffers = [];

const validExtensionOffer: GMContractExtensionProposal = {
  playerId: extensionPlayerId,
  teamId: extensionTeamId,
  startSeason: offerWorld.season + 1,
  years: 5,
  annualSalaryMillions: 15,
};


import {
  evaluateContractExtensionDecision,
} from "../../src/lib/play-gm/evaluateContractExtensionDecision";

import {
  evaluateContractExtensionValue,
} from "../../src/lib/play-gm/evaluateContractExtensionValue";

const negotiationWorld = structuredClone(offerWorld);

negotiationWorld.players[0].age = 26;
negotiationWorld.players[0].salaryMillions = 5;

const negotiationSnapshot =
  structuredClone(negotiationWorld);

const negotiationValue =
  evaluateContractExtensionValue(
    negotiationWorld,
    extensionPlayerId,
    4
  );

const marketOffer: GMContractExtensionProposal = {
  ...validExtensionOffer,
  years: negotiationValue.recommendedYears,
  annualSalaryMillions:
    negotiationValue.recommendedAnnualSalaryMillions,
};

const acceptedDecision =
  evaluateContractExtensionDecision(
    negotiationWorld,
    marketOffer,
    4
  );

assert.equal(acceptedDecision.decision, "accept");
pass("Market-value extension accepted");

assert.equal(acceptedDecision.counteroffer, undefined);
pass("Accepted offer does not generate counteroffer");

const generousDecision =
  evaluateContractExtensionDecision(
    negotiationWorld,
    {
      ...marketOffer,
      annualSalaryMillions:
        marketOffer.annualSalaryMillions * 1.25,
    },
    4
  );

assert.equal(generousDecision.decision, "accept");
pass("Above-market extension accepted");

const lowOffer = {
  ...marketOffer,
  annualSalaryMillions: Number(
    (marketOffer.annualSalaryMillions * 0.75).toFixed(3)
  ),
};

const counterDecision =
  evaluateContractExtensionDecision(
    negotiationWorld,
    lowOffer,
    4
  );

assert.equal(counterDecision.decision, "counter");
pass("Competitive below-market offer receives counteroffer");

assert.ok(counterDecision.counteroffer);
pass("Counteroffer contains revised contract terms");

assert.ok(
  counterDecision.counteroffer.annualSalaryMillions >
  lowOffer.annualSalaryMillions
);
pass("Counteroffer requests improved salary");

assert.equal(
  counterDecision.counteroffer.years,
  negotiationValue.recommendedYears
);
pass("Counteroffer reflects preferred contract duration");

const revisedOffer = {
  ...lowOffer,
  ...counterDecision.counteroffer,
};

assert.doesNotThrow(() =>
  validateContractExtensionOffer(
    negotiationWorld,
    revisedOffer
  )
);
pass("Counteroffer satisfies contract validation rules");

assert.equal(
  evaluateContractExtensionDecision(
    negotiationWorld,
    revisedOffer,
    4
  ).decision,
  "accept"
);
pass("Meeting counteroffer terms results in acceptance");

const rejectedDecision =
  evaluateContractExtensionDecision(
    negotiationWorld,
    {
      ...marketOffer,
      annualSalaryMillions: 0.8,
      years: 1,
    },
    4
  );

assert.equal(rejectedDecision.decision, "reject");
pass("Substantially below-market offer rejected");

assert.equal(rejectedDecision.counteroffer, undefined);
pass("Rejected offer does not generate counteroffer");

const shortDecision =
  evaluateContractExtensionDecision(
    negotiationWorld,
    {
      ...marketOffer,
      years: 1,
    },
    4
  );

assert.ok(
  shortDecision.score < acceptedDecision.score
);
pass("Insufficient guaranteed years reduce offer appeal");

assert.ok(
  generousDecision.score >= acceptedDecision.score
);
pass("Improved salary increases offer appeal");

for (const decision of [
  acceptedDecision,
  generousDecision,
  counterDecision,
  rejectedDecision,
  shortDecision,
]) {
  assert.ok(
    decision.score >= 0 &&
    decision.score <= 100
  );

  assert.ok(decision.reason.length > 0);
}

pass("All decisions contain bounded scores and explanations");

const unknownDecision =
  evaluateContractExtensionDecision(
    negotiationWorld,
    marketOffer,
    null
  );

assert.ok(
  ["accept", "reject", "counter"].includes(
    unknownDecision.decision
  )
);
pass("Missing WAR handled safely");

assert.throws(() =>
  evaluateContractExtensionDecision(
    negotiationWorld,
    {
      ...marketOffer,
      annualSalaryMillions: -5,
    },
    4
  )
);
pass("Invalid offers rejected before negotiation");

assert.throws(() =>
  evaluateContractExtensionDecision(
    negotiationWorld,
    marketOffer,
    NaN
  )
);
pass("Invalid player projections rejected");

assert.deepEqual(
  evaluateContractExtensionDecision(
    negotiationWorld,
    lowOffer,
    4
  ),
  counterDecision
);
pass("Negotiation decisions are deterministic");

assert.deepEqual(
  negotiationWorld,
  negotiationSnapshot
);
pass("Original universe remains unchanged");

console.log();
console.log("CONTRACT EXTENSION DECISIONS: PASS");
