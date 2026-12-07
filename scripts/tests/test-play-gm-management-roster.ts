import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  getAutomaticManagementTeamIds,
  setManagementResponsibilityControl,
} from "../../src/lib/play-gm/managementResponsibilityAuthorization";

import {
  runAIRosterManagement,
} from "../../src/lib/play-gm/runAIRosterManagement";

import {
  runAIOpeningDayPreparation,
} from "../../src/lib/play-gm/runAIOpeningDayPreparation";

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-04-01",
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

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const snapshot = structuredClone(universe);

const manual = getAutomaticManagementTeamIds(
  universe, 1, "rosterManagement"
);

assert.equal(manual.length, 29);
pass("Legacy saves retain 29 automatic roster organizations");

assert.ok(!manual.includes(1));
pass("Manual human roster management remains protected");

const delegated = setManagementResponsibilityControl(
  universe,
  1,
  "rosterManagement",
  "automatic"
);

const automatic = getAutomaticManagementTeamIds(
  delegated, 1, "rosterManagement"
);

assert.equal(automatic.length, 30);
pass("Delegated roster management includes all organizations");

assert.ok(automatic.includes(1));
pass("Human organization eligible for automatic roster management");

assert.deepEqual(
  automatic.filter(id => id !== 1),
  manual
);
pass("Delegation preserves all existing AI organizations");

assert.equal(
  getAutomaticManagementTeamIds(
    delegated, 1, "contractManagement"
  ).length,
  29
);
pass("Roster delegation does not delegate contracts");

assert.equal(
  getAutomaticManagementTeamIds(
    delegated, 1, "freeAgentSignings"
  ).length,
  29
);
pass("Roster delegation does not delegate free agency");

assert.equal(
  getAutomaticManagementTeamIds(
    delegated, 1, "lineupManagement"
  ).length,
  29
);
pass("Roster delegation does not delegate lineup management");

const reclaimed = setManagementResponsibilityControl(
  delegated,
  1,
  "rosterManagement",
  "manual"
);

assert.deepEqual(
  getAutomaticManagementTeamIds(
    reclaimed, 1, "rosterManagement"
  ),
  manual
);
pass("Reclaiming roster control restores original AI team list");

const other = setManagementResponsibilityControl(
  universe,
  2,
  "rosterManagement",
  "automatic"
);

assert.ok(
  getAutomaticManagementTeamIds(
    other, 2, "rosterManagement"
  ).includes(2)
);
pass("Roster delegation supports different human franchises");

assert.equal(
  typeof runAIRosterManagement,
  "function"
);
pass("Existing daily roster management engine remains available");

assert.equal(
  typeof runAIOpeningDayPreparation,
  "function"
);
pass("Existing Opening Day preparation engine remains available");

for (const filename of [
  "runAIRosterManagement.ts",
  "runAIOpeningDayPreparation.ts",
]) {
  const source = readFileSync(
    "src/lib/play-gm/" + filename,
    "utf8"
  );

  assert.ok(
    source.includes("getAutomaticManagementTeamIds(")
  );
  pass(filename + " uses management authorization");

  assert.ok(
    source.includes('"rosterManagement"')
  );
  pass(filename + " uses correct responsibility");

  assert.ok(
    source.includes("!automaticTeamIds.has(team.id)")
  );
  pass(filename + " filters organizations by delegation");

  assert.ok(
    !source.includes(
      "if (team.id === humanTeamId) continue;"
    )
  );
  pass(filename + " removes unconditional human exclusion");
}

const restored = JSON.parse(
  JSON.stringify(delegated)
) as GMUniverse;

assert.deepEqual(
  getAutomaticManagementTeamIds(
    restored, 1, "rosterManagement"
  ),
  automatic
);
pass("Roster delegation survives save serialization");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

console.log();
console.log(
  "ROSTER DELEGATION CHECKS: " +
  passed + "/22 PASS"
);
console.log("ROSTER MANAGEMENT DELEGATION: PASS");
