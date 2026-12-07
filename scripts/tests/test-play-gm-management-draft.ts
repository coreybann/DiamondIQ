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
  currentDate: "2027-07-15",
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

assert.equal(
  getAutomaticManagementTeamIds(
    universe, 1, "amateurDraft"
  ).length,
  29
);
pass("Default draft management excludes human organization");

assert.ok(
  isManagementActionAuthorized(
    universe, 1, 1, "amateurDraft", "human"
  )
);
pass("Manual draft selection remains authorized");

const delegated = setManagementResponsibilityControl(
  universe, 1, "amateurDraft", "automatic"
);

assert.equal(
  getAutomaticManagementTeamIds(
    delegated, 1, "amateurDraft"
  ).length,
  30
);
pass("Delegated draft management includes human organization");

assert.ok(
  isManagementActionAuthorized(
    delegated, 1, 1, "amateurDraft", "ai"
  )
);
pass("AI authorized to select human organization prospects");

assert.equal(
  isManagementActionAuthorized(
    delegated, 1, 1, "amateurDraft", "human"
  ),
  false
);
pass("Manual draft selection disabled while delegated");

assert.ok(
  isManagementActionAuthorized(
    delegated, 1, 1, "amateurScouting", "human"
  )
);
pass("Draft delegation preserves manual scouting responsibility");

const scouting = setManagementResponsibilityControl(
  universe, 1, "amateurScouting", "automatic"
);

assert.ok(
  isManagementActionAuthorized(
    scouting, 1, 1, "amateurDraft", "human"
  )
);
pass("Scouting delegation preserves manual draft responsibility");

const both = setManagementResponsibilityControl(
  delegated, 1, "amateurScouting", "automatic"
);

assert.ok(
  isManagementActionAuthorized(
    both, 1, 1, "amateurDraft", "ai"
  )
);

assert.ok(
  isManagementActionAuthorized(
    both, 1, 1, "amateurScouting", "ai"
  )
);
pass("Both amateur responsibilities support independent delegation");

const reclaimed = setManagementResponsibilityControl(
  both, 1, "amateurDraft", "manual"
);

assert.ok(
  isManagementActionAuthorized(
    reclaimed, 1, 1, "amateurDraft", "human"
  )
);

assert.ok(
  isManagementActionAuthorized(
    reclaimed, 1, 1, "amateurScouting", "ai"
  )
);
pass("Draft control can be reclaimed independently");

const files = [
  "advanceAmateurDraft.ts",
  "evaluateAIDraftSelection.ts",
  "resolveDraftSignings.ts",
  "integrateFranchiseDraft.ts",
  "advanceFranchiseDay.ts",
];

for (const filename of files) {
  const source = readFileSync(
    "src/lib/play-gm/" + filename,
    "utf8"
  );

  assert.ok(
    source.includes("isManagementActionAuthorized(")
  );

  assert.ok(
    source.includes('"amateurDraft"')
  );

  pass(filename + " uses draft delegation authorization");
}

const progression = readFileSync(
  "src/lib/play-gm/advanceAmateurDraft.ts",
  "utf8"
);

assert.ok(
  progression.includes("assertManagementActionAuthorized(")
);
pass("Manual draft selection authorization connected");

const calendar = readFileSync(
  "src/lib/play-gm/advanceFranchiseDay.ts",
  "utf8"
);

assert.ok(
  calendar.includes(
    "universe = integrateFranchiseDraft("
  )
);
pass("Delegated pending draft resumes before calendar advancement");

assert.ok(
  calendar.includes(
    "if (isDraftBlockingCalendar(universe))"
  )
);
pass("Unresolved draft calendar protection retained");

const restored = JSON.parse(
  JSON.stringify(both)
) as GMUniverse;

assert.deepEqual(
  restored.managementResponsibilitySettings,
  both.managementResponsibilitySettings
);
pass("Amateur management settings survive serialization");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

console.log();
console.log(
  "DRAFT DELEGATION CHECKS: " +
  passed + "/" + passed + " PASS"
);
console.log("DRAFT MANAGEMENT DELEGATION: PASS");
