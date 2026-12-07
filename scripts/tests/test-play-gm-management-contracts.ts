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
  runAIArbitrationRound,
} from "../../src/lib/play-gm/runAIArbitrationRound";

import {
  runAIContractOptionRound,
} from "../../src/lib/play-gm/runAIContractOptionRound";

import {
  runAIContractExtensions,
} from "../../src/lib/play-gm/runAIContractExtensions";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const snapshot = structuredClone(universe);

for (const responsibility of [
  "contractManagement",
  "contractExtensions",
] as const) {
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
  pass(responsibility + " includes delegated human organization");

  assert.equal(
    isManagementActionAuthorized(
      delegated, 1, 1, responsibility, "human"
    ),
    false
  );
  pass(responsibility + " protects delegated authority");

  const reclaimed = setManagementResponsibilityControl(
    delegated, 1, responsibility, "manual"
  );

  assert.ok(
    isManagementActionAuthorized(
      reclaimed, 1, 1, responsibility, "human"
    )
  );
  pass(responsibility + " supports reclaiming manual control");
}

const contracts = setManagementResponsibilityControl(
  universe, 1, "contractManagement", "automatic"
);

assert.ok(
  isManagementActionAuthorized(
    contracts, 1, 1, "contractExtensions", "human"
  )
);
pass("Contract delegation preserves manual extension negotiations");

const extensions = setManagementResponsibilityControl(
  universe, 1, "contractExtensions", "automatic"
);

assert.ok(
  isManagementActionAuthorized(
    extensions, 1, 1, "contractManagement", "human"
  )
);
pass("Extension delegation preserves manual contract decisions");

const both = setManagementResponsibilityControl(
  contracts, 1, "contractExtensions", "automatic"
);

assert.ok(
  isManagementActionAuthorized(
    both, 1, 1, "contractManagement", "ai"
  )
);

assert.ok(
  isManagementActionAuthorized(
    both, 1, 1, "contractExtensions", "ai"
  )
);
pass("Both contract responsibilities can be delegated together");

for (const responsibility of [
  "rosterManagement",
  "freeAgentSignings",
  "minorLeagueSignings",
] as const) {
  assert.ok(
    isManagementActionAuthorized(
      both, 1, 1, responsibility, "human"
    )
  );
}
pass("Contract delegation preserves unrelated responsibilities");

for (const world of [universe, both]) {
  assert.doesNotThrow(() =>
    runAIArbitrationRound(
      world, 1, new Map(), new Map()
    )
  );
}
pass("Arbitration engine accepts manual and delegated settings");

for (const world of [universe, both]) {
  assert.doesNotThrow(() =>
    runAIContractOptionRound(
      world, 1, new Map()
    )
  );
}
pass("Contract option engine accepts manual and delegated settings");

for (const world of [universe, both]) {
  assert.doesNotThrow(() =>
    runAIContractExtensions(
      world, 1, [], 3
    )
  );
}
pass("Extension engine accepts manual and delegated settings");

for (const [filename, responsibility] of [
  ["runAIArbitrationRound.ts", "contractManagement"],
  ["runAIContractOptionRound.ts", "contractManagement"],
  ["runAIContractExtensions.ts", "contractExtensions"],
]) {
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

const restored = JSON.parse(
  JSON.stringify(both)
) as GMUniverse;

assert.deepEqual(
  restored.managementResponsibilitySettings,
  both.managementResponsibilitySettings
);
pass("Contract delegation survives serialization");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

assert.equal(passed, 20);

console.log();
console.log("CONTRACT DELEGATION CHECKS: 20/20 PASS");
console.log("CONTRACT MANAGEMENT DELEGATION: PASS");
