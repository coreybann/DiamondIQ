import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  integrateFranchiseDraft,
} from "../../src/lib/play-gm/integrateFranchiseDraft";

import {
  runAIAmateurScouting,
} from "../../src/lib/play-gm/runAIAmateurScouting";

import {
  createSimulatedDraftCalendar,
} from "../../src/lib/play-gm/amateurDraftCalendar";

import {
  getScoutingResources,
} from "../../src/lib/play-gm/manageAmateurScouting";

import {
  setManagementResponsibilityControl,
} from "../../src/lib/play-gm/managementResponsibilityAuthorization";

const calendar = createSimulatedDraftCalendar(2027);

const date = new Date(
  calendar.scoutingStartDate + "T00:00:00Z"
);

while (
  ![1, 8, 15, 22].includes(date.getUTCDate())
) {
  date.setUTCDate(date.getUTCDate() + 1);
}

const scoutingDate = date.toISOString().slice(0, 10);

assert.ok(scoutingDate < calendar.draftStartDate);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: scoutingDate,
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

const seed = "management-scouting-test";
let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const snapshot = structuredClone(universe);

const manual = integrateFranchiseDraft(
  universe, 1, seed
).universe;

assert.equal(manual.amateurDraft!.status, "scouting");
pass("Scouting calendar initializes successfully");

assert.equal(
  manual.amateurDraft!.scoutingReports
    .filter(report => report.teamId === 1).length,
  0
);
pass("Manual human scouting remains protected");

assert.equal(
  new Set(
    manual.amateurDraft!.scoutingReports
      .map(report => report.teamId)
  ).size,
  29
);
pass("All 29 AI organizations conduct scouting");

const delegated = setManagementResponsibilityControl(
  universe, 1, "amateurScouting", "automatic"
);

const automatic = integrateFranchiseDraft(
  delegated, 1, seed
).universe;

assert.equal(
  new Set(
    automatic.amateurDraft!.scoutingReports
      .map(report => report.teamId)
  ).size,
  30
);
pass("Delegated scouting includes all 30 organizations");

assert.equal(
  automatic.amateurDraft!.scoutingReports
    .filter(report => report.teamId === 1).length,
  10
);
pass("Human organization receives automatic scouting reports");

assert.equal(
  getScoutingResources(automatic, 1).observationsUsed,
  10
);
pass("Automatic scouting consumes existing resources");

for (const team of automatic.teams) {
  const resources = getScoutingResources(
    automatic, team.id
  );

  assert.ok(
    resources.observationsUsed <= resources.dailyCapacity
  );
}
pass("All organizations respect daily scouting limits");

const repeated = runAIAmateurScouting(
  automatic, 1, seed
);

assert.equal(repeated.observationsAdded, 0);
assert.equal(repeated.universe, automatic);
pass("Repeated same-day scouting is idempotent");

const deterministic = integrateFranchiseDraft(
  delegated, 1, seed
).universe;

assert.deepEqual(
  deterministic.amateurDraft!.scoutingReports,
  automatic.amateurDraft!.scoutingReports
);
pass("Automatic scouting is deterministic");

const nextDate = new Date(
  scoutingDate + "T00:00:00Z"
);

nextDate.setUTCDate(nextDate.getUTCDate() + 1);

const offDay = {
  ...automatic,
  currentDate: nextDate.toISOString().slice(0, 10),
};

assert.equal(
  runAIAmateurScouting(offDay, 1, seed)
    .observationsAdded,
  0
);
pass("Automatic scouting respects scheduled observation days");

const reclaimed = setManagementResponsibilityControl(
  automatic, 1, "amateurScouting", "manual"
);

assert.deepEqual(
  reclaimed.amateurDraft!.scoutingReports,
  automatic.amateurDraft!.scoutingReports
);
pass("Reclaiming control preserves existing scouting reports");

assert.equal(
  automatic.managementResponsibilitySettings!
    .assignments.amateurDraft,
  "manual"
);
pass("Scouting automation does not delegate draft selections");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

console.log();
console.log(
  "AMATEUR SCOUTING DELEGATION CHECKS: " +
  passed + "/13 PASS"
);
console.log("AMATEUR SCOUTING DELEGATION: PASS");
