import "fake-indexeddb/auto";
import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  validateStartingRotation,
  updateTeamStartingRotation,
  saveFranchiseStartingRotation,
} from "../../src/lib/play-gm/updateTeamStartingRotation";

import {
  getTeamLineupConfiguration,
} from "../../src/lib/play-gm/persistTeamLineupConfigurations";

import {
  saveFranchise,
  getFranchise,
} from "../../src/lib/play-gm/franchiseStorage";

const players: GMPlayer[] =
  Array.from({ length: 8 }, (_, index) => ({
    id: 100 + index,
    name: `Test Player ${index + 1}`,
    age: 28,
    position: index === 7
      ? "CF"
      : index < 5 ? "SP" : "RP",
    bats: "R",
    throws: "R",
    organizationId: 1,
    rosterStatus: "active",
    onFortyMan: true,
    onActiveRoster: true,
    salaryMillions: 2,
    salaryType: "simulated",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  }));

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-04-01",
  season: 2027,
  players,
  transactions: [],
  teams: Array.from({ length: 30 }, (_, index) => ({
    id: index + 1,
    name: `Test Team ${index + 1}`,
    abbreviation: `T${index + 1}`,
    playerIds: index === 0
      ? players.map(player => player.id)
      : [],
    payrollMillions: 100,
    payrollKnown: true,
  })),
};

const rotation = [100, 101, 102, 103, 104];


import type {
  GMBullpenAssignment,
} from "../../src/lib/play-gm/teamLineupTypes";

import {
  validateBullpenAssignments,
  updateTeamBullpen,
  saveFranchiseBullpen,
} from "../../src/lib/play-gm/updateTeamBullpen";

const configured = updateTeamStartingRotation(
  universe, 1, 1, rotation
);

const assignments: GMBullpenAssignment[] = [
  { playerId: 105, role: "closer", priority: 1 },
  { playerId: 106, role: "setup", priority: 2 },
];


import {
  resolveTeamPitchingStaff,
} from "../../src/lib/play-gm/resolveTeamPitchingStaff";

import {
  updateTeamManagementModes,
} from "../../src/lib/play-gm/updateTeamManagementModes";

const automaticRotation = [100, 101, 102, 103, 104];
const automaticBullpen = [105, 106];

const manual = updateTeamBullpen(
  updateTeamStartingRotation(
    universe, 1, 1, [104, 103, 102, 101, 100]
  ),
  1, 1, assignments
);

let passed = 0;

function pass(label: string) {
  passed++;
  console.log(label + ": PASS");
}

function resolve(current: GMUniverse) {
  return resolveTeamPitchingStaff(
    current, 1,
    automaticRotation,
    automaticBullpen
  );
}

const snapshot = structuredClone(manual);

const resolved = resolve(manual);

assert.equal(resolved.manualManagement, true);
pass("Manual pitching management recognized");

assert.deepEqual(
  resolved.startingRotation,
  [104, 103, 102, 101, 100]
);
pass("Customized rotation order respected");

assert.deepEqual(resolved.bullpen, assignments);
pass("Customized bullpen roles respected");

assert.deepEqual(resolved.replacementStarterIds, []);
pass("Healthy rotation requires no replacements");

assert.deepEqual(manual, snapshot);
pass("Saved preferences remain unchanged");

const injured = structuredClone(manual);

injured.players.find(
  player => player.id === 103
)!.rosterStatus = "injured";

const injuryResult = resolve(injured);

assert.deepEqual(
  injuryResult.startingRotation,
  [104, 105, 102, 101, 100]
);
pass("Unavailable starter replaced in original rotation slot");

assert.deepEqual(
  injuryResult.replacementStarterIds,
  [105]
);
pass("Replacement starter identified");

assert.ok(
  injuryResult.unavailablePitcherIds.includes(103)
);
pass("Injured starter reported unavailable");

assert.ok(
  !injuryResult.bullpen.some(
    entry => entry.playerId === 105
  )
);
pass("Replacement starter removed from effective bullpen");

assert.deepEqual(
  getTeamLineupConfiguration(injured, 1)
    .startingRotation,
  [104, 103, 102, 101, 100]
);
pass("Temporary replacement preserves saved rotation");

const rested = resolveTeamPitchingStaff(
  manual, 1,
  automaticRotation,
  automaticBullpen,
  new Set([104])
);

assert.ok(!rested.startingRotation.includes(104));
pass("Externally unavailable pitcher excluded");

const injuredReliever = structuredClone(manual);

injuredReliever.players.find(
  player => player.id === 105
)!.rosterStatus = "injured";

const reliefResult = resolve(injuredReliever);

assert.ok(
  !reliefResult.bullpen.some(
    entry => entry.playerId === 105
  )
);
pass("Unavailable reliever excluded");

assert.equal(
  reliefResult.bullpen[0].role,
  "setup"
);
pass("Remaining reliever role preserved");

const traded = structuredClone(manual);

traded.players.find(
  player => player.id === 104
)!.organizationId = 2;

assert.ok(
  !resolve(traded).startingRotation.includes(104)
);
pass("Departed pitcher excluded");

const automatic = updateTeamManagementModes(
  manual, 1, 1, {
    pitchingManagement: "automatic",
  }
);

const automaticResult = resolve(automatic);

assert.equal(automaticResult.manualManagement, false);

assert.deepEqual(
  automaticResult.startingRotation,
  automaticRotation
);
pass("Automatic rotation restored when requested");

assert.ok(
  automaticResult.bullpen.every(
    entry => entry.role === "middle-relief"
  )
);
pass("Automatic mode ignores manual bullpen roles");

assert.deepEqual(
  resolve(universe).startingRotation,
  automaticRotation
);
pass("Legacy saves support automatic pitching");

const partial = structuredClone(manual);

partial.teamLineupConfigurations![0]
  .startingRotation = [104, 103];

const partialResult = resolve(partial);

assert.equal(partialResult.startingRotation.length, 5);

assert.deepEqual(
  partialResult.startingRotation.slice(0, 2),
  [104, 103]
);
pass("Incomplete manual rotation automatically completed");

const emptyBullpen = updateTeamBullpen(
  manual, 1, 1, []
);

assert.equal(resolve(emptyBullpen).bullpen.length, 2);
pass("Unassigned eligible relievers included automatically");

const combined = [
  ...resolved.startingRotation,
  ...resolved.bullpen.map(entry => entry.playerId),
];

assert.equal(new Set(combined).size, combined.length);
assert.equal(combined.length, 7);
pass("Effective pitching staff contains no duplicate players");

assert.ok(!combined.includes(107));
pass("Position players excluded");

assert.throws(() =>
  resolveTeamPitchingStaff(
    manual, 999,
    automaticRotation,
    automaticBullpen
  )
);
pass("Unknown organization rejected");

assert.throws(() =>
  resolveTeamPitchingStaff(
    manual, 1,
    automaticRotation,
    automaticBullpen,
    new Set([100, 101, 102])
  )
);
pass("Insufficient pitching staff rejected");

console.log();
console.log(
  `PITCHING STAFF RESOLUTION: ${passed}/23 PASS`
);
