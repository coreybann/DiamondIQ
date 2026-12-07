import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  GM_DEFAULT_MANAGEMENT_ASSIGNMENTS,
} from "../../src/lib/play-gm/managementResponsibilityTypes";

import {
  getManagementResponsibilitySettings,
  initializeManagementResponsibilitySettings,
  validateManagementResponsibilitySettings,
} from "../../src/lib/play-gm/managementResponsibilitySettings";

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2026-12-05",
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

const defaults = getManagementResponsibilitySettings(
  universe,
  1
);

assert.deepEqual(
  defaults.assignments,
  GM_DEFAULT_MANAGEMENT_ASSIGNMENTS
);
pass("Legacy franchises receive manual defaults");

assert.equal(defaults.humanTeamId, 1);
pass("Default settings belong to human organization");

assert.equal(defaults.updatedDate, universe.currentDate);
pass("Default settings use franchise calendar date");

assert.deepEqual(universe, snapshot);
pass("Settings retrieval does not mutate legacy universe");

const initialized =
  initializeManagementResponsibilitySettings(universe, 1);

assert.ok(initialized.managementResponsibilitySettings);
pass("Management settings initialized for persistence");

assert.notEqual(initialized, universe);
pass("Initialization creates independent universe");

assert.deepEqual(universe, snapshot);
pass("Original franchise preserved during initialization");

const withoutSettings = structuredClone(initialized);
delete withoutSettings.managementResponsibilitySettings;

assert.deepEqual(withoutSettings, snapshot);
pass("Initialization preserves all existing franchise data");

assert.equal(
  initializeManagementResponsibilitySettings(initialized, 1),
  initialized
);
pass("Repeated initialization is idempotent");

const configured = structuredClone(initialized);

configured.managementResponsibilitySettings!
  .assignments.rosterManagement = "automatic";

configured.managementResponsibilitySettings!
  .assignments.amateurDraft = "automatic";

const reinitialized =
  initializeManagementResponsibilitySettings(configured, 1);

assert.equal(reinitialized, configured);
pass("Existing management settings are not overwritten");

assert.equal(
  reinitialized.managementResponsibilitySettings!
    .assignments.rosterManagement,
  "automatic"
);
pass("Existing automatic assignments preserved");

assert.equal(
  reinitialized.managementResponsibilitySettings!
    .assignments.amateurDraft,
  "automatic"
);
pass("Multiple delegated responsibilities preserved");

const retrieved = getManagementResponsibilitySettings(
  configured,
  1
);

retrieved.assignments.rosterManagement = "manual";

assert.equal(
  configured.managementResponsibilitySettings!
    .assignments.rosterManagement,
  "automatic"
);
pass("Retrieved settings cannot mutate persisted assignments");

const second =
  initializeManagementResponsibilitySettings(universe, 2);

assert.equal(
  second.managementResponsibilitySettings!.humanTeamId,
  2
);
pass("Separate franchises support different human teams");

assert.equal(
  second.managementResponsibilitySettings!
    .assignments.rosterManagement,
  "manual"
);
pass("Separate franchises maintain independent assignments");

const saved = JSON.parse(
  JSON.stringify(configured)
) as GMUniverse;

assert.deepEqual(
  getManagementResponsibilitySettings(saved, 1),
  configured.managementResponsibilitySettings
);
pass("Serialized franchises preserve management settings");

const advanced = {
  ...saved,
  currentDate: "2027-04-01",
};

assert.deepEqual(
  getManagementResponsibilitySettings(advanced, 1),
  configured.managementResponsibilitySettings
);
pass("Calendar advancement preserves existing settings");

const nextSeason = {
  ...advanced,
  season: 2028,
  currentDate: "2027-11-15",
};

assert.deepEqual(
  getManagementResponsibilitySettings(nextSeason, 1),
  configured.managementResponsibilitySettings
);
pass("Season changes preserve management settings");

assert.throws(
  () => getManagementResponsibilitySettings(universe, 999),
  /Invalid human organization/
);
pass("Unknown human organization rejected");

assert.throws(
  () => getManagementResponsibilitySettings(universe, 0),
  /Invalid human organization/
);
pass("Invalid human organization identifier rejected");

assert.throws(
  () => getManagementResponsibilitySettings(configured, 2),
  /organization mismatch/
);
pass("Settings cannot be reused by another organization");

function invalidSettings(
  mutate: (settings: any) => void
) {
  const settings = structuredClone(
    configured.managementResponsibilitySettings!
  );

  mutate(settings);

  validateManagementResponsibilitySettings(
    configured,
    1,
    settings
  );
}

assert.throws(
  () => invalidSettings(
    settings => settings.modelVersion = 2
  ),
  /Unsupported/
);
pass("Unsupported settings version rejected");

assert.throws(
  () => invalidSettings(
    settings => settings.updatedDate = "2026-02-30"
  ),
  /Invalid management settings date/
);
pass("Invalid calendar date rejected");

assert.throws(
  () => invalidSettings(
    settings => settings.updatedDate = "2027-01-01"
  ),
  /future/
);
pass("Future settings date rejected");

assert.throws(
  () => invalidSettings(
    settings => delete settings.assignments.rosterManagement
  ),
  /Incomplete/
);
pass("Missing responsibility rejected");

assert.throws(
  () => invalidSettings(
    settings => settings.assignments.trades = "automatic"
  ),
  /unknown/
);
pass("Unsupported responsibility rejected");

assert.throws(
  () => invalidSettings(
    settings => settings.assignments.rosterManagement = "invalid"
  ),
  /Invalid management control/
);
pass("Invalid control assignment rejected");

assert.throws(
  () => invalidSettings(
    settings => settings.assignments = null
  ),
  /Invalid management assignments/
);
pass("Malformed assignment data rejected");

assert.throws(
  () => invalidSettings(
    settings => {
      delete settings.assignments.rosterManagement;
      settings.assignments.trades = "automatic";
    }
  ),
  /Missing management responsibility/
);
pass("Unknown replacement responsibility rejected");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged after all operations");

console.log();
console.log(
  "MANAGEMENT SETTINGS CHECKS: " +
  passed + "/30 PASS"
);
console.log("MANAGEMENT SETTINGS INITIALIZATION: PASS");
