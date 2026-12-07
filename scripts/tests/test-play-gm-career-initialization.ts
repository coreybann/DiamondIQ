import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

import {
  initializePlayerCareerHistory,
  getPlayerCareerRecord,
} from "../../src/lib/play-gm/initializePlayerCareerHistory";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

function makePlayer(
  id: number,
  organizationId: number | null
): GMPlayer {
  return {
    id,
    name: "Player " + id,
    age: 25,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId,
    rosterStatus:
      organizationId === null
        ? "free-agent"
        : "minor-league",
    onFortyMan: false,
    onActiveRoster: false,
    salaryMillions: null,
    salaryType: "unknown",
    contractStatus: "Unknown",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  };
}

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
      playerIds: index === 0 ? [100] : [],
      payrollMillions: 100,
      payrollKnown: true,
    })
  ),
  players: [
    makePlayer(100, 1),
    makePlayer(200, null),
  ],
  transactions: [],
};

const snapshot = structuredClone(universe);

const initialized = initializePlayerCareerHistory(universe);

assert.equal(
  initialized.playerCareerHistory?.players.length,
  2
);
pass("Existing players receive career records");

assert.equal(
  initialized.playerCareerHistory?.modelVersion,
  1
);
pass("Versioned career history initialized");

const player = getPlayerCareerRecord(initialized, 100)!;

assert.equal(player.identity.name, "Player 100");
assert.equal(player.identity.position, "SS");
pass("Player identity preserved");

assert.equal(player.firstTrackedDate, universe.currentDate);
pass("Career tracking start date recorded");

assert.equal(player.organizations[0].teamId, 1);
pass("Existing organization recorded");

assert.equal(player.organizations[0].joinedDate, null);
pass("Unknown acquisition dates are not invented");

const freeAgent = getPlayerCareerRecord(initialized, 200)!;

assert.equal(freeAgent.organizations.length, 0);
pass("Free agents do not receive fictional organizations");

assert.equal(player.debutDate, null);
assert.equal(player.seasons.length, 0);
pass("Unknown historical statistics and debut dates preserved");

assert.equal(player.contracts.length, 0);
assert.equal(player.earnings.length, 0);
pass("Historical financial records are not fabricated");

assert.equal(
  initializePlayerCareerHistory(initialized),
  initialized
);
pass("Repeated initialization is idempotent");

const expanded = structuredClone(initialized);

expanded.currentDate = "2027-01-15";
expanded.players.push(makePlayer(300, 2));
expanded.teams[1].playerIds.push(300);

const refreshed = initializePlayerCareerHistory(expanded);

assert.equal(
  refreshed.playerCareerHistory?.players.length,
  3
);
pass("New players receive career records");

assert.equal(
  getPlayerCareerRecord(refreshed, 300)?.firstTrackedDate,
  "2027-01-15"
);
pass("New players receive correct tracking dates");

assert.deepEqual(
  getPlayerCareerRecord(refreshed, 100),
  player
);
pass("Existing career records remain unchanged");

assert.equal(
  refreshed.playerCareerHistory?.initializedDate,
  universe.currentDate
);
pass("Original history initialization date preserved");

assert.equal(
  refreshed.playerCareerHistory?.lastUpdatedDate,
  expanded.currentDate
);
pass("History update date recorded");

assert.equal(
  getPlayerCareerRecord(refreshed, 999),
  null
);
pass("Unknown player lookup returns null");

const detached = getPlayerCareerRecord(refreshed, 100)!;
detached.identity.name = "Modified";

assert.equal(
  getPlayerCareerRecord(refreshed, 100)?.identity.name,
  "Player 100"
);
pass("Career lookups protect stored records");

const duplicate = structuredClone(universe);
duplicate.players.push(makePlayer(100, null));

assert.throws(() =>
  initializePlayerCareerHistory(duplicate)
);
pass("Duplicate player IDs rejected");

const invalidOrganization = structuredClone(universe);
invalidOrganization.players[0].organizationId = 999;

assert.throws(() =>
  initializePlayerCareerHistory(invalidOrganization)
);
pass("Unknown organizations rejected");

const duplicateHistory = structuredClone(initialized);

duplicateHistory.playerCareerHistory!.players.push(
  structuredClone(
    duplicateHistory.playerCareerHistory!.players[0]
  )
);

assert.throws(() =>
  initializePlayerCareerHistory(duplicateHistory)
);
pass("Duplicate career records rejected");

const retired = structuredClone(initialized);

retired.players = retired.players.filter(
  entry => entry.id !== 100
);

retired.teams[0].playerIds = [];

const retiredRecord =
  retired.playerCareerHistory!.players.find(
    entry => entry.identity.playerId === 100
  )!;

retiredRecord.status = "retired";
retiredRecord.retirementDate = "2026-12-05";

const preserved = initializePlayerCareerHistory(retired);

assert.equal(
  getPlayerCareerRecord(preserved, 100)?.status,
  "retired"
);
pass("Retired career records preserved");

const collision = structuredClone(retired);
collision.players.push(makePlayer(100, null));

assert.throws(() =>
  initializePlayerCareerHistory(collision)
);
pass("Retired player ID reuse rejected");

const restored = JSON.parse(
  JSON.stringify(refreshed)
) as GMUniverse;

assert.deepEqual(
  restored.playerCareerHistory,
  refreshed.playerCareerHistory
);
pass("Initialized careers survive serialization");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

assert.equal(passed, 24);

console.log();
console.log("CAREER INITIALIZATION CHECKS: 24/24 PASS");
console.log("CAREER INITIALIZATION: PASS");
