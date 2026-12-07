import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  GM_MANAGEMENT_RESPONSIBILITIES,
} from "../../src/lib/play-gm/managementResponsibilityTypes";

import {
  getManagementResponsibilityControl,
  isManagementActionAuthorized,
  assertManagementActionAuthorized,
  getAutomaticManagementTeamIds,
  setManagementResponsibilityControl,
} from "../../src/lib/play-gm/managementResponsibilityAuthorization";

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

for (const responsibility of GM_MANAGEMENT_RESPONSIBILITIES) {
  assert.equal(
    getManagementResponsibilityControl(
      universe, 1, 1, responsibility
    ),
    "manual"
  );

  assert.ok(
    isManagementActionAuthorized(
      universe, 1, 1, responsibility, "human"
    )
  );

  assert.equal(
    isManagementActionAuthorized(
      universe, 1, 1, responsibility, "ai"
    ),
    false
  );
}

pass("All default responsibilities remain human controlled");

for (const responsibility of GM_MANAGEMENT_RESPONSIBILITIES) {
  for (let teamId = 2; teamId <= 30; teamId++) {
    assert.equal(
      getManagementResponsibilityControl(
        universe, 1, teamId, responsibility
      ),
      "automatic"
    );

    assert.ok(
      isManagementActionAuthorized(
        universe, 1, teamId, responsibility, "ai"
      )
    );

    assert.equal(
      isManagementActionAuthorized(
        universe, 1, teamId, responsibility, "human"
      ),
      false
    );
  }
}

pass("All 29 AI organizations remain independently controlled");

assert.equal(
  getAutomaticManagementTeamIds(
    universe, 1, "rosterManagement"
  ).length,
  29
);
pass("Default automatic management excludes human team");

const delegated = setManagementResponsibilityControl(
  universe,
  1,
  "rosterManagement",
  "automatic"
);

assert.equal(
  delegated.managementResponsibilitySettings!
    .assignments.rosterManagement,
  "automatic"
);
pass("Individual responsibility can be delegated");

assert.ok(
  isManagementActionAuthorized(
    delegated, 1, 1, "rosterManagement", "ai"
  )
);
pass("AI authorized for delegated human responsibility");

assert.equal(
  isManagementActionAuthorized(
    delegated, 1, 1, "rosterManagement", "human"
  ),
  false
);
pass("Manual actions blocked while responsibility delegated");

assert.equal(
  getAutomaticManagementTeamIds(
    delegated, 1, "rosterManagement"
  ).length,
  30
);
pass("Delegated responsibility includes all 30 organizations");

assert.ok(
  getAutomaticManagementTeamIds(
    delegated, 1, "rosterManagement"
  ).includes(1)
);
pass("Human organization included in delegated AI operations");

assert.equal(
  getAutomaticManagementTeamIds(
    delegated, 1, "lineupManagement"
  ).length,
  29
);
pass("Unrelated responsibilities remain manual");

assert.ok(
  isManagementActionAuthorized(
    delegated, 1, 1, "lineupManagement", "human"
  )
);
pass("Human retains control of unrelated responsibilities");

const multiple = setManagementResponsibilityControl(
  delegated,
  1,
  "amateurDraft",
  "automatic"
);

assert.equal(
  multiple.managementResponsibilitySettings!
    .assignments.rosterManagement,
  "automatic"
);
pass("New delegation preserves previous assignments");

assert.equal(
  multiple.managementResponsibilitySettings!
    .assignments.amateurDraft,
  "automatic"
);
pass("Multiple responsibilities can be delegated independently");

const reclaimed = setManagementResponsibilityControl(
  multiple,
  1,
  "rosterManagement",
  "manual"
);

assert.ok(
  isManagementActionAuthorized(
    reclaimed, 1, 1, "rosterManagement", "human"
  )
);
pass("Human can reclaim delegated responsibility");

assert.equal(
  isManagementActionAuthorized(
    reclaimed, 1, 1, "rosterManagement", "ai"
  ),
  false
);
pass("Reclaimed responsibility removes AI authorization");

assert.ok(
  isManagementActionAuthorized(
    reclaimed, 1, 1, "amateurDraft", "ai"
  )
);
pass("Reclaiming one responsibility preserves other delegations");

assert.equal(
  setManagementResponsibilityControl(
    reclaimed, 1, "rosterManagement", "manual"
  ),
  reclaimed
);
pass("Unchanged assignment is idempotent");

const advanced = {
  ...reclaimed,
  currentDate: "2027-01-15",
};

const changed = setManagementResponsibilityControl(
  advanced,
  1,
  "internationalSignings",
  "automatic"
);

assert.equal(
  changed.managementResponsibilitySettings!.updatedDate,
  "2027-01-15"
);
pass("Assignment changes record current franchise date");

assert.throws(
  () => assertManagementActionAuthorized(
    universe, 1, 1, "rosterManagement", "ai"
  ),
  /not authorized/
);
pass("Unauthorized AI actions rejected");

assert.throws(
  () => assertManagementActionAuthorized(
    universe, 1, 2, "rosterManagement", "human"
  ),
  /not authorized/
);
pass("Human cannot manage another organization");

assert.doesNotThrow(
  () => assertManagementActionAuthorized(
    delegated, 1, 1, "rosterManagement", "ai"
  )
);
pass("Authorized delegated actions permitted");

assert.throws(
  () => getManagementResponsibilityControl(
    universe, 1, 999, "rosterManagement"
  ),
  /Unknown management organization/
);
pass("Unknown organization rejected");

assert.throws(
  () => setManagementResponsibilityControl(
    universe, 999, "rosterManagement", "automatic"
  ),
  /Invalid human organization/
);
pass("Invalid human organization rejected");

assert.throws(
  () => setManagementResponsibilityControl(
    delegated, 2, "rosterManagement", "manual"
  ),
  /organization mismatch/
);
pass("Existing settings protected against organization mismatch");

assert.throws(
  () => setManagementResponsibilityControl(
    universe, 1, "trades" as any, "automatic"
  ),
  /Unknown management responsibility/
);
pass("Unsupported trade delegation rejected");

assert.throws(
  () => setManagementResponsibilityControl(
    universe, 1, "rosterManagement", "invalid" as any
  ),
  /Invalid management control/
);
pass("Invalid control assignment rejected");

assert.throws(
  () => isManagementActionAuthorized(
    universe, 1, 1, "rosterManagement", "invalid" as any
  ),
  /Invalid management actor/
);
pass("Invalid management actor rejected");

const second = setManagementResponsibilityControl(
  universe, 2, "pitchingManagement", "automatic"
);

assert.equal(
  second.managementResponsibilitySettings!.humanTeamId,
  2
);

assert.equal(
  second.managementResponsibilitySettings!
    .assignments.rosterManagement,
  "manual"
);
pass("Separate franchises preserve independent delegation");

const restored = JSON.parse(
  JSON.stringify(changed)
) as GMUniverse;

assert.deepEqual(
  getAutomaticManagementTeamIds(
    restored, 1, "internationalSignings"
  ),
  getAutomaticManagementTeamIds(
    changed, 1, "internationalSignings"
  )
);
pass("Delegation authorization survives serialization");

const withoutSettings = structuredClone(changed);
delete withoutSettings.managementResponsibilitySettings;

assert.deepEqual(
  withoutSettings,
  { ...snapshot, currentDate: "2027-01-15" }
);
pass("Management changes preserve roster and financial data");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

console.log();
console.log(
  "MANAGEMENT AUTHORIZATION CHECKS: " +
  passed + "/30 PASS"
);
console.log("MANAGEMENT AUTHORIZATION: PASS");
