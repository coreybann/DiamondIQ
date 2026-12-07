import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  isManagementActionAuthorized,
  getAutomaticManagementTeamIds,
  setManagementResponsibilityControl,
} from "../../src/lib/play-gm/managementResponsibilityAuthorization";

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-01-15",
  season: 2027,
  teams: Array.from(
    { length: 30 },
    (_, index) => ({
      id: index + 1,
      name: "Team " + (index + 1),
      abbreviation: "T" + (index + 1),
      playerIds: [],
      payrollMillions: 100,
      payrollKnown: true,
    })
  ),
  players: [],
  transactions: [],
};


import {
  runAILeagueOfferRound,
} from "../../src/lib/play-gm/runAILeagueOfferRound";

import {
  runAILeagueNegotiationRound,
} from "../../src/lib/play-gm/runAILeagueNegotiationRound";

import {
  runAITeamOfferRound,
} from "../../src/lib/play-gm/runAITeamOfferRound";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const snapshot = structuredClone(universe);

const manualOffers = runAILeagueOfferRound(
  universe, 1, new Map(), 0
);

assert.equal(manualOffers.teamsProcessed, 29);
pass("Manual free agency processes 29 AI organizations");

const automatic = setManagementResponsibilityControl(
  universe, 1, "freeAgentSignings", "automatic"
);

const automaticOffers = runAILeagueOfferRound(
  automatic, 1, new Map(), 0
);

assert.equal(automaticOffers.teamsProcessed, 30);
pass("Delegated free agency processes all 30 organizations");

assert.throws(() =>
  runAITeamOfferRound(universe, 1, 1, [], 0)
);
pass("Manual human organization rejects automatic offer round");

assert.doesNotThrow(() =>
  runAITeamOfferRound(automatic, 1, 1, [], 0)
);
pass("Delegated human organization accepts automatic offer round");

const manualNegotiations = runAILeagueNegotiationRound(
  universe, 1, new Map()
);

assert.equal(manualNegotiations.teamsProcessed, 29);
pass("Manual negotiation round processes 29 organizations");

const automaticNegotiations = runAILeagueNegotiationRound(
  automatic, 1, new Map()
);

assert.equal(automaticNegotiations.teamsProcessed, 30);
pass("Delegated negotiation round processes 30 organizations");

const reclaimed = setManagementResponsibilityControl(
  automatic, 1, "freeAgentSignings", "manual"
);

assert.equal(
  runAILeagueOfferRound(
    reclaimed, 1, new Map(), 0
  ).teamsProcessed,
  29
);
pass("Reclaiming free agency restores manual control");

for (const filename of [
  "executeAIPlayerSigning.ts",
  "reviseAIContractForPlayerDemand.ts",
  "runAILeagueNegotiationRound.ts",
  "runAILeagueOfferRound.ts",
  "runAITeamOfferRound.ts",
  "resolveHumanFreeAgentOffers.ts",
]) {
  const source = readFileSync(
    "src/lib/play-gm/" + filename,
    "utf8"
  );

  assert.ok(
    source.includes("isManagementActionAuthorized(")
  );

  assert.ok(
    source.includes('"freeAgentSignings"')
  );

  pass(filename + " respects free agency delegation");
}

assert.ok(
  isManagementActionAuthorized(
    automatic, 1, 1, "rosterManagement", "human"
  )
);
pass("Automatic free agency preserves manual roster control");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

console.log();
console.log(
  "SIGNING ROUND DELEGATION CHECKS: " +
  passed + "/15 PASS"
);
console.log("SIGNING ROUND DELEGATION: PASS");
