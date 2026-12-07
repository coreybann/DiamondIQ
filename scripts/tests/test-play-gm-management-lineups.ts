import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  setManagementResponsibilityControl,
} from "../../src/lib/play-gm/managementResponsibilityAuthorization";

import {
  shouldUseManualManagementConfiguration,
} from "../../src/lib/play-gm/resolveManagementConfiguration";

import {
  updateTeamBattingLineup,
} from "../../src/lib/play-gm/updateTeamBattingLineup";

import {
  updateTeamStartingRotation,
} from "../../src/lib/play-gm/updateTeamStartingRotation";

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

function lineup(
  world: GMUniverse,
  configuredManual = true,
  teamId = 1
) {
  return shouldUseManualManagementConfiguration(
    world,
    teamId,
    "lineupManagement",
    configuredManual
  );
}

function pitching(
  world: GMUniverse,
  configuredManual = true,
  teamId = 1
) {
  return shouldUseManualManagementConfiguration(
    world,
    teamId,
    "pitchingManagement",
    configuredManual
  );
}

assert.equal(lineup(universe), true);
pass("Legacy manual batting lineups preserved");

assert.equal(pitching(universe), true);
pass("Legacy manual pitching configurations preserved");

assert.equal(lineup(universe, false), false);
pass("Legacy automatic batting lineups preserved");

assert.equal(pitching(universe, false), false);
pass("Legacy automatic pitching configurations preserved");

const lineupDelegated =
  setManagementResponsibilityControl(
    universe, 1, "lineupManagement", "automatic"
  );

assert.equal(lineup(lineupDelegated), false);
pass("Delegated batting lineups use automatic selections");

assert.equal(pitching(lineupDelegated), true);
pass("Lineup delegation preserves manual pitching");

const pitchingDelegated =
  setManagementResponsibilityControl(
    universe, 1, "pitchingManagement", "automatic"
  );

assert.equal(pitching(pitchingDelegated), false);
pass("Delegated pitching uses automatic selections");

assert.equal(lineup(pitchingDelegated), true);
pass("Pitching delegation preserves manual batting lineups");

const bothDelegated =
  setManagementResponsibilityControl(
    lineupDelegated,
    1,
    "pitchingManagement",
    "automatic"
  );

assert.equal(lineup(bothDelegated), false);
assert.equal(pitching(bothDelegated), false);
pass("Both responsibilities can be automated simultaneously");

const lineupReclaimed =
  setManagementResponsibilityControl(
    bothDelegated,
    1,
    "lineupManagement",
    "manual"
  );

assert.equal(lineup(lineupReclaimed), true);
assert.equal(pitching(lineupReclaimed), false);
pass("Batting lineup control can be reclaimed independently");

const bothReclaimed =
  setManagementResponsibilityControl(
    lineupReclaimed,
    1,
    "pitchingManagement",
    "manual"
  );

assert.equal(lineup(bothReclaimed), true);
assert.equal(pitching(bothReclaimed), true);
pass("Both manual responsibilities can be restored");

assert.equal(lineup(bothReclaimed, false), false);
assert.equal(pitching(bothReclaimed, false), false);
pass("Manual responsibility respects existing automatic configuration");

for (let teamId = 2; teamId <= 30; teamId++) {
  assert.equal(
    lineup(bothReclaimed, true, teamId),
    false
  );

  assert.equal(
    pitching(bothReclaimed, true, teamId),
    false
  );
}

pass("Other organizations remain automatically managed");

assert.throws(
  () => updateTeamBattingLineup(
    lineupDelegated,
    1,
    1,
    {} as Parameters<typeof updateTeamBattingLineup>[3]
  ),
  /Management action is not authorized/
);
pass("Delegated manual batting lineup edits rejected");

assert.throws(
  () => updateTeamStartingRotation(
    pitchingDelegated,
    1,
    1,
    []
  ),
  /Management action is not authorized/
);
pass("Delegated manual rotation edits rejected");

const restored = JSON.parse(
  JSON.stringify(bothDelegated)
) as GMUniverse;

assert.equal(lineup(restored), false);
assert.equal(pitching(restored), false);
pass("Lineup and pitching delegation survives serialization");

for (const filename of [
  "resolveTeamBattingLineup.ts",
  "resolveTeamPitchingStaff.ts",
]) {
  const source = readFileSync(
    "src/lib/play-gm/" + filename,
    "utf8"
  );

  assert.ok(
    source.includes(
      "shouldUseManualManagementConfiguration("
    )
  );
  pass(filename + " uses delegation-aware resolution");
}

for (const filename of [
  "updateTeamBattingLineup.ts",
  "updateTeamStartingRotation.ts",
]) {
  const source = readFileSync(
    "src/lib/play-gm/" + filename,
    "utf8"
  );

  assert.ok(
    source.includes(
      "assertManagementActionAuthorized("
    )
  );
  pass(filename + " enforces manual editing authorization");
}

const withoutSettings = structuredClone(bothReclaimed);

delete withoutSettings.managementResponsibilitySettings;

assert.deepEqual(withoutSettings, snapshot);
pass("Delegation preserves existing franchise data");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

console.log();
console.log(
  "LINEUP AND PITCHING DELEGATION CHECKS: " +
  passed + "/22 PASS"
);
console.log("LINEUP AND PITCHING DELEGATION: PASS");
