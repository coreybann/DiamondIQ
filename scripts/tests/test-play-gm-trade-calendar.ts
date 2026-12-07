import assert from "node:assert/strict";
import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";
import type {
  GMTradeProposal,
} from "../../src/lib/play-gm/tradeTypes";
import {
  evaluateTradeEligibility,
} from "../../src/lib/play-gm/evaluateTradeEligibility";

function player(
  id: number,
  organizationId: number,
  onFortyMan = true
): GMPlayer {
  return {
    id,
    name: `Player ${id}`,
    age: 25,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId,
    rosterStatus: onFortyMan ? "40-man" : "minor-league",
    onFortyMan,
    onActiveRoster: false,
    salaryMillions: 2,
    salaryType: "simulated",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  };
}

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-14",
  currentDate: "2026-11-14",
  season: 2027,
  teams: [
    {
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [1, 2, 3],
      payrollMillions: 6,
      payrollKnown: true,
    },
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [4, 5],
      payrollMillions: 4,
      payrollKnown: true,
    },
  ],
  players: [
    player(1, 147),
    player(2, 147),
    player(3, 147, false),
    player(4, 111),
    player(5, 111, false),
  ],
  transactions: [],
};

const proposal: GMTradeProposal = {
  teamAId: 147,
  teamBId: 111,
  teamAPlayerIds: [1, 3],
  teamBPlayerIds: [4],
};


import {
  evaluateTradeCalendar,
} from "../../src/lib/play-gm/evaluateTradeCalendar";

const cases: [string, boolean, string][] = [
  ["2026-11-14", true, "Previous-year offseason"],
  ["2027-01-15", true, "Winter offseason"],
  ["2027-03-15", true, "Spring training"],
  ["2027-04-15", true, "Regular season"],
  ["2027-07-30", true, "Before trade deadline"],
  ["2027-07-31", true, "Trade deadline day"],
  ["2027-08-01", false, "After trade deadline"],
  ["2027-09-15", false, "Late regular season"],
  ["2027-10-15", false, "Postseason"],
  ["2027-11-04", false, "Before offseason reopening"],
  ["2027-11-05", true, "Offseason reopening"],
];

for (const [date, expected, label] of cases) {
  assert.equal(
    evaluateTradeCalendar(date, 2027).tradesAllowed,
    expected
  );

  assert.equal(
    evaluateTradeEligibility(
      { ...universe, currentDate: date },
      proposal
    ).eligible,
    expected
  );

  console.log(label + ": PASS");
}

assert.equal(
  evaluateTradeCalendar(
    "2027-08-01",
    2027,
    "2027-08-02",
    "2027-11-03"
  ).tradesAllowed,
  true
);

console.log("Custom trade deadline supported: PASS");

assert.throws(
  () => evaluateTradeCalendar("2027-02-30", 2027),
  /Invalid trade calendar/
);

console.log("Invalid calendar date rejected: PASS");

assert.throws(
  () => evaluateTradeCalendar(
    "2027-07-15",
    2027,
    "2027-07-31",
    "2027-07-01"
  ),
  /Invalid trade calendar/
);

console.log("Invalid deadline ordering rejected: PASS");

assert.throws(
  () => evaluateTradeCalendar("2029-04-01", 2027),
  /outside the franchise season/
);

console.log("Incorrect franchise season rejected: PASS");

console.log("TRADE CALENDAR TESTS: PASS");
