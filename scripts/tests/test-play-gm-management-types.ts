import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  GM_MANAGEMENT_RESPONSIBILITIES,
  GM_MANAGEMENT_RESPONSIBILITY_LABELS,
  GM_DEFAULT_MANAGEMENT_ASSIGNMENTS,
} from "../../src/lib/play-gm/managementResponsibilityTypes";

import type {
  GMManagementAssignments,
  GMManagementResponsibilitySettings,
} from "../../src/lib/play-gm/managementResponsibilityTypes";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

assert.equal(
  GM_MANAGEMENT_RESPONSIBILITIES.length,
  11
);
pass("All eleven management responsibilities defined");

assert.equal(
  new Set(GM_MANAGEMENT_RESPONSIBILITIES).size,
  11
);
pass("Management responsibility identifiers are unique");

assert.deepEqual(
  Object.keys(GM_DEFAULT_MANAGEMENT_ASSIGNMENTS).sort(),
  [...GM_MANAGEMENT_RESPONSIBILITIES].sort()
);
pass("Default assignments cover every responsibility");

assert.ok(
  Object.values(GM_DEFAULT_MANAGEMENT_ASSIGNMENTS)
    .every(value => value === "manual")
);
pass("All responsibilities default to human control");

assert.deepEqual(
  Object.keys(GM_MANAGEMENT_RESPONSIBILITY_LABELS).sort(),
  [...GM_MANAGEMENT_RESPONSIBILITIES].sort()
);
pass("Every responsibility has an interface label");

assert.ok(
  Object.values(GM_MANAGEMENT_RESPONSIBILITY_LABELS)
    .every(label => label.trim().length > 0)
);
pass("Management labels are nonempty");

assert.ok(
  Object.isFrozen(GM_DEFAULT_MANAGEMENT_ASSIGNMENTS)
);
pass("Default assignments protected against mutation");

const firstAssignments: GMManagementAssignments = {
  ...GM_DEFAULT_MANAGEMENT_ASSIGNMENTS,
};

const secondAssignments: GMManagementAssignments = {
  ...GM_DEFAULT_MANAGEMENT_ASSIGNMENTS,
};

firstAssignments.rosterManagement = "automatic";

assert.equal(
  secondAssignments.rosterManagement,
  "manual"
);
pass("Franchise assignment objects remain independent");

assert.equal(
  GM_DEFAULT_MANAGEMENT_ASSIGNMENTS.rosterManagement,
  "manual"
);
pass("Franchise changes preserve global defaults");

const settings: GMManagementResponsibilitySettings = {
  modelVersion: 1,
  humanTeamId: 147,
  updatedDate: "2026-12-05",
  assignments: firstAssignments,
};

assert.equal(settings.humanTeamId, 147);
pass("Settings identify the human organization");

assert.equal(settings.modelVersion, 1);
pass("Management settings support versioned persistence");

const serialized = JSON.parse(
  JSON.stringify(settings)
);

assert.deepEqual(serialized, settings);
pass("Management settings survive serialization");

const legacy: Pick<
  GMUniverse,
  "managementResponsibilitySettings"
> = {};

assert.equal(
  legacy.managementResponsibilitySettings,
  undefined
);
pass("Existing saves support absent management settings");

const modern: Pick<
  GMUniverse,
  "managementResponsibilitySettings"
> = {
  managementResponsibilitySettings: settings,
};

assert.deepEqual(
  structuredClone(modern),
  modern
);
pass("Management settings support universe cloning");

console.log();
console.log(
  "MANAGEMENT TYPE CHECKS: " +
  passed + "/14 PASS"
);
console.log("MANAGEMENT RESPONSIBILITY TYPES: PASS");
