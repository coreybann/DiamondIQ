import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMLeagueRumor,
} from "../../src/lib/play-gm/leagueNewsTypes";

import {
  generateTradeRumors,
} from "../../src/lib/play-gm/generateTradeRumors";

import {
  generateFreeAgencyRumors,
} from "../../src/lib/play-gm/generateFreeAgencyRumors";

import {
  resolveLeagueRumor,
  resolveLeagueRumors,
} from "../../src/lib/play-gm/resolveLeagueRumors";

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

const date = "2026-12-06";

const player: GMPlayer = {
  id: 100,
  name: "Test Player",
  age: 28,
  position: "OF",
  bats: "R",
  throws: "R",
  organizationId: 147,
  rosterStatus: "active",
  onFortyMan: true,
  onActiveRoster: true,
  salaryMillions: 10,
  salaryType: "simulated",
  contractStatus: "under-contract",
  prospectProjectionScore: null,
  prospectDevelopmentScore: null,
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: date,
  currentDate: date,
  season: 2027,
  teams: [
    {
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [100],
      payrollMillions: 10,
      payrollKnown: true,
    },
    {
      id: 121,
      name: "New York Mets",
      abbreviation: "NYM",
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    },
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [],
      payrollMillions: 0,
      payrollKnown: true,
    },
  ],
  players: [player],
  transactions: [],
};

const tradeUniverse = generateTradeRumors(
  universe,
  [{
    playerId: 100,
    interestedTeamId: 121,
    interestScore: 85,
    relatedEventId: "negotiation:1",
  }]
);

const tradeRumor =
  tradeUniverse.leagueNews!.rumors[0];

assert.equal(
  resolveLeagueRumors(tradeUniverse),
  tradeUniverse
);
pass("Unresolved rumor remains active");

function completeTrade(
  teamId: number,
  transactionDate = "2026-12-08",
  currentDate = transactionDate
): GMUniverse {
  return {
    ...tradeUniverse,
    currentDate,
    players: [{
      ...player,
      organizationId: teamId,
    }],
    transactions: [{
      id: "completed-trade",
      date: transactionDate,
      type: "trade",
      teamIds: [147, teamId],
      playerIds: [100],
      description: "Completed player trade.",
    }],
  };
}

const completed = completeTrade(121);
const snapshot = structuredClone(completed);

const confirmed = resolveLeagueRumors(completed);

assert.equal(
  confirmed.leagueNews?.rumors[0].status,
  "confirmed"
);
pass("Trade to interested organization confirms rumor");

assert.equal(
  confirmed.leagueNews?.rumors[0].resolvedDate,
  "2026-12-08"
);
pass("Trade resolution date preserved");

assert.equal(
  confirmed.leagueNews?.rumors[0].updatedDate,
  "2026-12-08"
);
pass("Rumor update date recorded");

assert.deepEqual(
  confirmed.leagueNews?.articles,
  tradeUniverse.leagueNews?.articles
);
pass("Original rumor articles preserved");

assert.deepEqual(completed, snapshot);
pass("Original universe unchanged");

assert.equal(
  resolveLeagueRumors(confirmed),
  confirmed
);
pass("Repeated resolution idempotent");

const unexpected = resolveLeagueRumors(
  completeTrade(111)
);

assert.equal(
  unexpected.leagueNews?.rumors[0].status,
  "denied"
);
pass("Trade to different organization denies reported destination");

const expired = resolveLeagueRumors({
  ...tradeUniverse,
  currentDate: "2026-12-13",
});

assert.equal(
  expired.leagueNews?.rumors[0].status,
  "expired"
);
pass("Rumor expires on expiration date");

assert.equal(
  expired.leagueNews?.rumors[0].resolvedDate,
  "2026-12-13"
);
pass("Expiration date preserved");

assert.equal(
  resolveLeagueRumors({
    ...tradeUniverse,
    currentDate: "2026-12-12",
  }).leagueNews?.rumors[0].status,
  "active"
);
pass("Rumor remains active before expiration");

assert.equal(
  resolveLeagueRumors(
    completeTrade(121, "2026-12-13")
  ).leagueNews?.rumors[0].status,
  "confirmed"
);
pass("Deadline-day trade takes precedence over expiration");

assert.equal(
  resolveLeagueRumors(
    completeTrade(121, "2026-12-14")
  ).leagueNews?.rumors[0].status,
  "expired"
);
pass("Trade after expiration does not confirm rumor");

assert.equal(
  resolveLeagueRumors(
    completeTrade(
      121,
      "2026-12-08",
      "2026-12-15"
    )
  ).leagueNews?.rumors[0].status,
  "confirmed"
);
pass("Delayed processing recognizes timely transaction");

assert.equal(
  resolveLeagueRumors({
    ...completed,
    transactions: [],
  }).leagueNews?.rumors[0].status,
  "expired"
);
pass("Ownership change alone does not confirm trade");

assert.equal(
  resolveLeagueRumors({
    ...tradeUniverse,
    players: [],
  }).leagueNews?.rumors[0].status,
  "expired"
);
pass("Missing player closes active rumor");

const freeAgent: GMPlayer = {
  ...player,
  organizationId: null,
  rosterStatus: "free-agent",
  onFortyMan: false,
  onActiveRoster: false,
};

const freeAgencyUniverse =
  generateFreeAgencyRumors(
    {
      ...universe,
      players: [freeAgent],
    },
    [{
      playerId: 100,
      interestedTeamId: 121,
      interestScore: 85,
      relatedEventId: "offer:1",
    }]
  );

assert.equal(
  resolveLeagueRumors(freeAgencyUniverse),
  freeAgencyUniverse
);
pass("Unsigned free agent rumor remains active");

function completeSigning(
  teamId: number
): GMUniverse {
  return {
    ...freeAgencyUniverse,
    currentDate: "2026-12-09",
    players: [{
      ...player,
      organizationId: teamId,
    }],
    transactions: [{
      id: "completed-signing",
      date: "2026-12-09",
      type: "signing",
      teamIds: [teamId],
      playerIds: [100],
      description: "Signed free agent.",
    }],
  };
}

assert.equal(
  resolveLeagueRumors(
    completeSigning(121)
  ).leagueNews?.rumors[0].status,
  "confirmed"
);
pass("Signing with interested organization confirms rumor");

assert.equal(
  resolveLeagueRumors(
    completeSigning(111)
  ).leagueNews?.rumors[0].status,
  "denied"
);
pass("Signing elsewhere denies reported destination");

assert.equal(
  resolveLeagueRumors({
    ...freeAgencyUniverse,
    currentDate: "2026-12-14",
  }).leagueNews?.rumors[0].status,
  "expired"
);
pass("Unsigned free agency rumor expires");

assert.equal(
  resolveLeagueRumors({
    ...completeSigning(121),
    transactions: [],
  }).leagueNews?.rumors[0].status,
  "expired"
);
pass("Roster assignment alone does not confirm signing");

assert.equal(
  resolveLeagueRumor(
    {
      ...tradeUniverse,
      currentDate: "2026-12-05",
    },
    {
      ...tradeRumor,
      status: "confirmed",
    }
  ).status,
  "confirmed"
);
pass("Resolved rumors cannot be reopened");

assert.throws(() =>
  resolveLeagueRumor(
    tradeUniverse,
    {
      ...tradeRumor,
      expirationDate: "2026-12-01",
    }
  )
);
pass("Invalid expiration chronology rejected");

assert.throws(() =>
  resolveLeagueRumor(
    {
      ...tradeUniverse,
      currentDate: "2026-12-05",
    },
    tradeRumor
  )
);
pass("Premature resolution rejected");

assert.throws(() =>
  resolveLeagueRumor(
    tradeUniverse,
    {
      ...tradeRumor,
      expirationDate: "invalid",
    }
  )
);
pass("Invalid expiration date rejected");

const renewed = generateTradeRumors(
  expired,
  [{
    playerId: 100,
    interestedTeamId: 121,
    interestScore: 90,
    relatedEventId: "negotiation:2",
  }]
);

assert.equal(
  renewed.leagueNews?.rumors.length,
  2
);
pass("New interest can generate rumor after expiration");

assert.equal(
  renewed.leagueNews?.rumors[1].status,
  "active"
);
pass("Renewed rumor has independent lifecycle");

assert.equal(
  renewed.leagueNews?.rumors[0].status,
  "expired"
);
pass("Previous rumor history retained");

assert.ok(
  resolveLeagueRumors(universe).leagueNews
);
pass("Existing saves without news remain compatible");

assert.equal(passed, 29);

console.log();
console.log("RUMOR RESOLUTION CHECKS: 29/29 PASS");
console.log("LEAGUE RUMOR RESOLUTION: PASS");
