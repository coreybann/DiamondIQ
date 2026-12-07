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


import {
  updateCareerContractHistory,
  calculateRecordedCareerEarnings,
} from "../../src/lib/play-gm/updateCareerContractHistory";

universe.players[0].contractTerms = {
  startSeason: 2027,
  endSeason: 2029,
  guaranteedYears: 3,
  annualSalaryMillions: 12,
  signedDate: "2026-12-05",
  source: "simulated-contract",
};

universe.players[0].salaryMillions = 12;
universe.players[0].salaryType = "simulated";

const snapshot = structuredClone(universe);

const initialized =
  updateCareerContractHistory(universe);

const career =
  getPlayerCareerRecord(initialized, 100)!;

assert.equal(career.contracts.length, 1);
pass("Major league contract recorded");

assert.equal(
  career.contracts[0].contractType,
  "major-league"
);
pass("Major league contract classified");

assert.equal(
  career.contracts[0].annualSalaryMillions,
  12
);
pass("Annual contract salary preserved");

assert.equal(
  career.contracts[0].guaranteedValueMillions,
  36
);
pass("Guaranteed contract value calculated");

assert.equal(career.contracts[0].startSeason, 2027);
assert.equal(career.contracts[0].endSeason, 2029);
pass("Contract season range preserved");

assert.equal(career.contracts[0].source, "simulated");
pass("Simulated contract source preserved");

assert.equal(
  career.earnings[0].salaryEarnedMillions,
  null
);
pass("Contract commitments are not treated as earnings");

assert.equal(
  calculateRecordedCareerEarnings(career)
    .totalEarningsMillions,
  null
);
pass("Unknown actual career earnings remain unknown");

assert.equal(
  updateCareerContractHistory(initialized),
  initialized
);
pass("Repeated contract snapshots are idempotent");

const traded = structuredClone(initialized);

traded.currentDate = "2027-01-10";
traded.players[0].organizationId = 2;
traded.teams[0].playerIds = [];
traded.teams[1].playerIds = [100];

const afterTrade =
  updateCareerContractHistory(traded);

assert.equal(
  getPlayerCareerRecord(afterTrade, 100)
    ?.contracts.length,
  1
);
pass("Trades do not duplicate unchanged major league contracts");

const minorSigned = structuredClone(afterTrade);

minorSigned.currentDate = "2027-01-15";
minorSigned.players[1].organizationId = 3;
minorSigned.players[1].rosterStatus = "minor-league";
minorSigned.teams[2].playerIds = [200];

minorSigned.players[1].minorLeagueContract = {
  modelVersion: 1,
  teamId: 3,
  signedDate: "2027-01-15",
  startSeason: 2027,
  endSeason: 2027,
  minorLeagueSalaryMillions: 0.04,
  majorLeagueSalaryMillions: 0.8,
  nonRosterInvitation: true,
  status: "active",
};

const afterMinor =
  updateCareerContractHistory(minorSigned);

const minorCareer =
  getPlayerCareerRecord(afterMinor, 200)!;

assert.equal(
  minorCareer.contracts[0].contractType,
  "minor-league"
);
pass("Minor league contracts recorded");

assert.equal(
  minorCareer.contracts[0].annualSalaryMillions,
  0.04
);
pass("Minor league salary preserved");

assert.equal(
  minorCareer.contracts[0].guaranteedValueMillions,
  null
);
pass("Minor league guarantees are not assumed");

const selected = structuredClone(afterMinor);

selected.currentDate = "2027-03-25";
selected.players[1].minorLeagueContract!.status =
  "selected";

selected.players[1].onFortyMan = true;
selected.players[1].rosterStatus = "40-man";

selected.players[1].contractTerms = {
  startSeason: 2027,
  endSeason: 2027,
  guaranteedYears: 1,
  annualSalaryMillions: 0.8,
  signedDate: "2027-03-25",
  source: "simulated-contract",
};

const afterSelection =
  updateCareerContractHistory(selected);

assert.equal(
  getPlayerCareerRecord(afterSelection, 200)
    ?.contracts.length,
  2
);
pass("Contract selection preserves both contract records");

const salaryOnly = structuredClone(universe);

delete salaryOnly.players[0].contractTerms;
salaryOnly.players[0].salaryType = "listed";

const listed = updateCareerContractHistory(salaryOnly);

const listedCareer =
  getPlayerCareerRecord(listed, 100)!;

assert.equal(
  listedCareer.contracts[0].annualSalaryMillions,
  12
);
pass("Known listed salary recorded");

assert.equal(
  listedCareer.contracts[0].signedDate,
  null
);
assert.equal(
  listedCareer.contracts[0].endSeason,
  null
);
pass("Unknown contract dates remain unknown");

assert.equal(
  listedCareer.contracts[0].source,
  "historical"
);
pass("Listed salary source preserved");

const projected = structuredClone(salaryOnly);
projected.players[0].salaryType = "projected";

assert.equal(
  getPlayerCareerRecord(
    updateCareerContractHistory(projected),
    100
  )?.contracts.length,
  0
);
pass("Projected salaries are not recorded as actual contracts");

const changedSalary = structuredClone(listed);
changedSalary.players[0].salaryMillions = 15;

const afterSalaryChange =
  updateCareerContractHistory(changedSalary);

assert.equal(
  getPlayerCareerRecord(afterSalaryChange, 100)
    ?.contracts.length,
  2
);
pass("Salary changes preserve earlier financial observations");

const renewed = structuredClone(afterSelection);

renewed.currentDate = "2030-01-10";
renewed.season = 2030;

renewed.players[0].contractTerms = {
  startSeason: 2030,
  endSeason: 2032,
  guaranteedYears: 3,
  annualSalaryMillions: 20,
  signedDate: "2030-01-10",
  source: "simulated-contract",
};

const afterRenewal =
  updateCareerContractHistory(renewed);

assert.equal(
  getPlayerCareerRecord(afterRenewal, 100)
    ?.contracts.length,
  2
);
pass("New contracts preserve previous contracts");

assert.equal(
  getPlayerCareerRecord(afterRenewal, 100)
    ?.earnings.length,
  2
);
pass("Multiple earnings seasons supported");

const paid = structuredClone(career);

paid.earnings = [
  {
    season: 2027,
    salaryEarnedMillions: 12,
    bonusesEarnedMillions: 0.5,
    source: "simulated",
  },
  {
    season: 2028,
    salaryEarnedMillions: 12,
    bonusesEarnedMillions: 0,
    source: "simulated",
  },
];

const earnings =
  calculateRecordedCareerEarnings(paid);

assert.equal(earnings.knownSalaryMillions, 24);
pass("Known recorded salary earnings aggregated");

assert.equal(earnings.knownBonusesMillions, 0.5);
pass("Known recorded bonuses aggregated");

assert.equal(earnings.totalEarningsMillions, 24.5);
assert.equal(earnings.complete, true);
pass("Complete recorded earnings calculated");

paid.earnings[1].salaryEarnedMillions = null;

assert.equal(
  calculateRecordedCareerEarnings(paid)
    .totalEarningsMillions,
  null
);
pass("Incomplete earnings are not presented as full totals");

const invalid = structuredClone(universe);
invalid.players[0].contractTerms!.annualSalaryMillions = -5;

assert.throws(() =>
  updateCareerContractHistory(invalid)
);
pass("Negative contract values rejected");

const duplicate = structuredClone(paid);
duplicate.earnings.push(
  structuredClone(duplicate.earnings[0])
);

assert.throws(() =>
  calculateRecordedCareerEarnings(duplicate)
);
pass("Duplicate earnings seasons rejected");

assert.deepEqual(universe, snapshot);
pass("Original franchise remains unchanged");

assert.equal(passed, 28);

console.log();
console.log("CAREER CONTRACT CHECKS: 28/28 PASS");
console.log("CAREER CONTRACT HISTORY: PASS");
