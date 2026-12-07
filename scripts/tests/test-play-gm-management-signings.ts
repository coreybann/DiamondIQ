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

const responsibilities = [
  "freeAgentSignings",
  "minorLeagueSignings",
  "internationalScouting",
  "internationalSignings",
] as const;

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const snapshot = structuredClone(universe);

for (const responsibility of responsibilities) {
  assert.equal(
    getAutomaticManagementTeamIds(
      universe, 1, responsibility
    ).length,
    29
  );
  pass(responsibility + " preserves manual defaults");

  const delegated = setManagementResponsibilityControl(
    universe, 1, responsibility, "automatic"
  );

  assert.equal(
    getAutomaticManagementTeamIds(
      delegated, 1, responsibility
    ).length,
    30
  );
  pass(responsibility + " supports automatic human management");

  for (const other of responsibilities) {
    if (other === responsibility) continue;

    assert.ok(
      isManagementActionAuthorized(
        delegated, 1, 1, other, "human"
      )
    );
  }

  pass(responsibility + " preserves unrelated responsibilities");

  const reclaimed = setManagementResponsibilityControl(
    delegated, 1, responsibility, "manual"
  );

  assert.equal(
    getAutomaticManagementTeamIds(
      reclaimed, 1, responsibility
    ).length,
    29
  );

  pass(responsibility + " can be reclaimed");
}

let automatic = universe;

for (const responsibility of responsibilities) {
  automatic = setManagementResponsibilityControl(
    automatic, 1, responsibility, "automatic"
  );
}

for (const responsibility of responsibilities) {
  assert.ok(
    isManagementActionAuthorized(
      automatic, 1, 1, responsibility, "ai"
    )
  );
}

pass("All four responsibilities can be delegated together");

for (const responsibility of [
  "rosterManagement",
  "contractManagement",
  "contractExtensions",
] as const) {
  assert.ok(
    isManagementActionAuthorized(
      automatic, 1, 1, responsibility, "human"
    )
  );
}

pass("Signing delegation preserves roster and contract control");

const integrations = [
  ["runAIInternationalScouting.ts", "internationalScouting"],
  ["runAIInternationalSignings.ts", "internationalSignings"],
  ["runAIMinorLeagueSignings.ts", "minorLeagueSignings"],
  ["runDailyFreeAgencyRound.ts", "freeAgentSignings"],
  ["submitAIContractOffer.ts", "freeAgentSignings"],
  ["submitRankedAIContractOffer.ts", "freeAgentSignings"],
  ["negotiateAIContractOffer.ts", "freeAgentSignings"],
  ["reviseAIContractOffer.ts", "freeAgentSignings"],
  ["evaluateAISigningEligibility.ts", "freeAgentSignings"],
  ["executeAISigningWithRosterSpace.ts", "freeAgentSignings"],
  ["evaluateAIRosterSpace.ts", "freeAgentSignings"],
];

for (const [filename, responsibility] of integrations) {
  const source = readFileSync(
    "src/lib/play-gm/" + filename,
    "utf8"
  );

  assert.ok(
    source.includes("isManagementActionAuthorized(")
  );

  assert.ok(
    source.includes('"' + responsibility + '"')
  );

  pass(filename + " uses responsibility authorization");
}

const rosterSource = readFileSync(
  "src/lib/play-gm/evaluateAIRosterSpace.ts",
  "utf8"
);

assert.ok(
  rosterSource.includes('"rosterManagement"')
);

assert.ok(
  rosterSource.includes("rosterSpaceRequired &&")
);

pass("Signing-related roster changes require roster delegation");

const restored = JSON.parse(
  JSON.stringify(automatic)
) as GMUniverse;

assert.deepEqual(
  restored.managementResponsibilitySettings,
  automatic.managementResponsibilitySettings
);

pass("Signing delegation survives serialization");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

console.log();
console.log(
  "SIGNING DELEGATION CHECKS: " +
  passed + "/32 PASS"
);
console.log("SIGNING DELEGATION: PASS");
