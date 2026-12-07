import assert from "node:assert/strict";
import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";
import { activateRosterPlayer } from "../../src/lib/play-gm/activateRosterPlayer";
import { evaluateActiveRosterEligibility } from "../../src/lib/play-gm/evaluateActiveRosterEligibility";

function pass(label: string) {
  console.log(`${label}: PASS`);
}

function makePlayer(
  id: number,
  teamId: number,
  overrides: Partial<GMPlayer> = {}
): GMPlayer {
  return {
    id,
    name: `Player ${id}`,
    age: 27,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId: teamId,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
    salaryMillions: 2,
    salaryType: "simulated",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
    ...overrides,
  };
}

const players: GMPlayer[] = [
  makePlayer(100, 1),
  makePlayer(101, 2),
  makePlayer(102, 1, {
    rosterStatus: "minor-league",
    onFortyMan: false,
  }),
  makePlayer(103, 1, {
    rosterStatus: "injured",
  }),
  makePlayer(104, 1, {
    rosterStatus: "designated-for-assignment",
    onFortyMan: false,
  }),
];

const teams: GMTeam[] = Array.from(
  { length: 30 },
  (_, index) => ({
    id: index + 1,
    name: `Team ${index + 1}`,
    abbreviation: `T${index + 1}`,
    playerIds: players
      .filter(p => p.organizationId === index + 1)
      .map(p => p.id),
    payrollMillions: 100,
    payrollKnown: true,
  })
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2026-12-05",
  season: 2027,
  teams,
  players,
  transactions: [],
};


import { getSeasonalRosterLimits } from "../../src/lib/play-gm/getSeasonalRosterLimits";
import { updateMinorLeagueOptionAccounting } from "../../src/lib/play-gm/updateMinorLeagueOptionAccounting";
import { initializeMinorLeagueOptions } from "../../src/lib/play-gm/initializeMinorLeagueOptions";
import { runAIRosterManagement } from "../../src/lib/play-gm/runAIRosterManagement";

const opening = "2027-03-25";
const ending = "2027-10-03";

const normal = getSeasonalRosterLimits(
  "2027-06-01", opening, ending
);

assert.equal(normal.activeRosterLimit, 26);
assert.equal(normal.pitcherLimit, 13);
pass("Standard roster limits enforced");

const september = getSeasonalRosterLimits(
  "2027-09-01", opening, ending
);

assert.equal(september.activeRosterLimit, 28);
assert.equal(september.pitcherLimit, 14);
pass("September roster expansion enforced");

const initialized = initializeMinorLeagueOptions(universe);

assert.equal(
  initialized.players.find(p => p.id === 100)
    ?.minorLeagueOptions?.remainingOptionYears,
  null
);
pass("Unknown historical options preserved");

const assigned: GMUniverse = {
  ...initialized,
  season: 2027,
  currentDate: "2027-04-01",
  players: initialized.players.map(player =>
    player.id === 100
      ? {
          ...player,
          rosterStatus: "minor-league",
          onFortyMan: true,
          onActiveRoster: false,
          minorLeagueOptions: {
            remainingOptionYears: 2,
            season: 2027,
            optionUsedThisSeason: false,
            optionalAssignmentsThisSeason: 1,
            optionalAssignmentDaysThisSeason: 0,
            lastOptionalAssignmentDate: "2027-04-01",
            lastRecallDate: null,
            source: "simulated",
          },
        }
      : player
  ),
};

const day19 = updateMinorLeagueOptionAccounting(
  { ...assigned, currentDate: "2027-04-20" },
  opening,
  ending
);

const options = (state: GMUniverse) =>
  state.players.find(p => p.id === 100)!
    .minorLeagueOptions!;

assert.equal(options(day19).remainingOptionYears, 2);
assert.equal(options(day19).optionalAssignmentDaysThisSeason, 19);
pass("Option preserved before 20-day threshold");

const day20 = updateMinorLeagueOptionAccounting(
  { ...day19, currentDate: "2027-04-21" },
  opening,
  ending
);

assert.equal(options(day20).remainingOptionYears, 1);
assert.equal(options(day20).optionUsedThisSeason, true);
assert.equal(options(day20).optionalAssignmentDaysThisSeason, 20);
pass("Option year consumed at 20 days");

const repeated = updateMinorLeagueOptionAccounting(
  day20, opening, ending
);

assert.deepEqual(options(repeated), options(day20));
pass("Repeated accounting does not double count");

const later = updateMinorLeagueOptionAccounting(
  { ...day20, currentDate: "2027-05-01" },
  opening,
  ending
);

assert.equal(options(later).remainingOptionYears, 1);
assert.equal(options(later).optionalAssignmentDaysThisSeason, 30);
pass("Only one option year consumed per season");

const aiInput: GMUniverse = {
  ...universe,
  season: 2027,
  currentDate: "2027-06-01",
};

const original = structuredClone(aiInput);

const ai = runAIRosterManagement(
  aiInput,
  1,
  opening,
  ending,
  new Map()
);

assert.equal(
  ai.universe.players.find(p => p.id === 101)
    ?.onActiveRoster,
  true
);
pass("AI fills eligible active roster vacancy");

assert.deepEqual(
  ai.universe.players.filter(p => p.organizationId === 1),
  original.players.filter(p => p.organizationId === 1)
);
pass("Human organization protected");

assert.deepEqual(aiInput, original);
pass("Original universe unchanged");

const offseason = runAIRosterManagement(
  { ...aiInput, currentDate: "2027-01-01" },
  1,
  opening,
  ending,
  new Map()
);

assert.equal(offseason.activations, 0);
pass("Offseason automatic activation prevented");

console.log("\nROSTER MANAGEMENT TESTS: PASS");
