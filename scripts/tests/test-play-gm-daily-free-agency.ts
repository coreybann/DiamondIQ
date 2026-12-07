import assert from "node:assert/strict";
import { runDailyFreeAgencyRound } from "../../src/lib/play-gm/runDailyFreeAgencyRound";
import type { GMUniverse } from "../../src/lib/play-gm/universeTypes";

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-14",
  currentDate: "2026-11-17",
  season: 2027,
  teams: [
    108,109,110,111,112,113,114,115,116,117,
    118,119,120,121,133,134,135,136,137,138,
    139,140,141,142,143,144,145,146,147,158
  ].map(id => ({
    id,
    name: `Team ${id}`,
    abbreviation: String(id),
    playerIds: [],
    payrollMillions: 0,
    payrollKnown: true,
  })),
  players: [],
  transactions: [],
  contractOffers: [],
  freeAgentCandidates: [],
};

function run(input: GMUniverse) {
  return runDailyFreeAgencyRound(
    input,
    147,
    [],
    new Map(),
    new Map()
  );
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const before = structuredClone(universe);
const first = run(universe);

assert.equal(first.summary.processed, true);
assert.equal(first.summary.offerGenerationScheduled, true);
pass("Offseason market processes daily");

assert.equal(
  first.universe.lastFreeAgencyRoundDate,
  universe.currentDate
);
pass("Daily processing date recorded");

assert.equal(first.universe.currentDate, universe.currentDate);
pass("Market processing does not advance calendar");

const repeated = run(first.universe);

assert.equal(repeated.summary.processed, false);
assert.equal(repeated.summary.transactionsCreated, 0);
assert.deepEqual(repeated.universe, first.universe);
pass("Duplicate daily processing prevented");

const next = run({
  ...first.universe,
  currentDate: "2026-11-18",
});

assert.equal(next.summary.processed, true);
pass("Next market day processes normally");

const monday = run({
  ...universe,
  currentDate: "2027-07-19",
});

assert.equal(monday.summary.offerGenerationScheduled, true);
pass("Regular-season Monday offer generation enabled");

const tuesday = run({
  ...universe,
  currentDate: "2027-07-20",
});

assert.equal(tuesday.summary.offerGenerationScheduled, false);
assert.equal(tuesday.summary.processed, true);
pass("Unscheduled day permits market processing without new offers");

assert.equal(first.summary.playersSigned, 0);
assert.equal(first.summary.transactionsCreated, 0);
pass("Empty free agent market creates no transactions");

assert.deepEqual(
  first.universe.teams.find(t => t.id === 147),
  universe.teams.find(t => t.id === 147)
);
pass("Human organization preserved in empty market");

assert.throws(() =>
  runDailyFreeAgencyRound(
    universe, 999, [], new Map(), new Map()
  )
);
pass("Invalid human organization rejected");

assert.throws(() =>
  runDailyFreeAgencyRound(
    universe, 147, [], new Map(), new Map(), -1
  )
);
pass("Invalid offer limit rejected");

assert.throws(() =>
  run({
    ...universe,
    currentDate: "invalid",
  })
);
pass("Invalid market date rejected");

assert.deepEqual(universe, before);
pass("Original universe preserved");

console.log("DAILY FREE AGENCY TESTS: PASS");
