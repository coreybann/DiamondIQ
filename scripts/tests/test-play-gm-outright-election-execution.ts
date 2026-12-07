import {
  canSignFreeAgent,
} from "../../src/lib/play-gm/canSignFreeAgent";
import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  executeOutrightFreeAgencyElection,
} from "../../src/lib/play-gm/executeOutrightFreeAgencyElection";

function fixture(): GMUniverse {
  return {
    schemaVersion: 1,
    initializedAt: "2026-11-14",
    currentDate: "2026-11-18",
    season: 2027,

    teams: [{
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: [100],
      payrollMillions: 120,
      payrollKnown: true,
    }],

    players: [{
      id: 100,
      name: "Test Player",
      age: 25,
      position: "SS",
      bats: "R",
      throws: "R",
      organizationId: 147,
      rosterStatus: "designated-for-assignment",
      onFortyMan: false,
      onActiveRoster: false,
      salaryMillions: 1.5,
      salaryType: "listed",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
      assignmentRights: {
        majorLeagueServiceDays: 100,
        previousCareerOutrights: 0,
        priorSeasonSuperTwo: false,
      },
    }],

    transactions: [],

    dfaRecords: [{
      id: "dfa-1",
      playerId: 100,
      teamId: 147,
      designationDate: "2026-11-14",
      resolutionDeadline: "2026-11-21",
      status: "cleared-waivers",
      waiverStartDate: "2026-11-15",
      waiverDeadline: "2026-11-17",
      resolvedDate: null,
      acquiringTeamId: null,
      salaryMillionsAtDesignation: 1.5,
    }],

    waiverClaims: [],
  };
}


function eligibleFixture(): GMUniverse {
  const universe = fixture();

  universe.players[0]
    .assignmentRights!.majorLeagueServiceDays = 860;

  return universe;
}

function execute(universe = eligibleFixture()) {
  return executeOutrightFreeAgencyElection(
    universe, 147, "dfa-1"
  );
}

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const original = eligibleFixture();
const before = structuredClone(original);
const result = execute(original);

assert.equal(
  result.players[0].rosterStatus,
  "free-agent"
);
assert.equal(result.players[0].organizationId, null);
assert.equal(result.players[0].onFortyMan, false);
assert.equal(result.players[0].onActiveRoster, false);
pass("Player transferred to free agency");

assert.deepEqual(result.teams[0].playerIds, []);
pass("Former organization membership removed");

assert.equal(result.players[0].salaryMillions, null);
assert.equal(result.players[0].salaryType, "unknown");
pass("Former salary separated from free-agent record");

assert.equal(
  result.teams[0].payrollMillions,
  original.teams[0].payrollMillions
);
assert.equal(result.teams[0].payrollKnown, false);
pass("Former organization payroll protected");

const obligation =
  result.retainedSalaryObligations![0];

assert.equal(obligation.playerId, 100);
assert.equal(obligation.teamId, 147);
assert.equal(obligation.annualSalaryMillions, 1.5);
assert.equal(obligation.retainedSalaryMillions, null);
assert.equal(obligation.status, "requires-review");
pass("Unresolved salary obligation recorded");

assert.equal(
  result.dfaRecords![0].status,
  "released"
);
assert.equal(
  result.dfaRecords![0].resolvedDate,
  original.currentDate
);
pass("DFA record resolved");

assert.equal(result.transactions.length, 1);
assert.equal(result.transactions[0].type, "release");
assert.match(
  result.transactions[0].description,
  /elected free agency/
);
pass("Player election transaction recorded");

assert.throws(
  () => execute(result),
  /must clear waivers/
);
pass("Duplicate election prevented");

assert.throws(
  () => execute(fixture()),
  /not eligible/
);
pass("Ineligible player election rejected");

const unknown = eligibleFixture();
unknown.players[0].assignmentRights = undefined;

assert.throws(
  () => execute(unknown),
  /not eligible/
);
pass("Unknown election rights protected");

const repeat = fixture();

repeat.players[0]
  .assignmentRights!.previousCareerOutrights = 1;

assert.equal(
  execute(repeat).players[0].rosterStatus,
  "free-agent"
);
pass("Repeat outright election executed");

const arbitration = fixture();

arbitration.players[0]
  .assignmentRights!.majorLeagueServiceDays = 516;

assert.equal(
  execute(arbitration).players[0].rosterStatus,
  "free-agent"
);
pass("Three-year player election executed");

const unknownSalary = eligibleFixture();
unknownSalary.players[0].salaryMillions = null;

assert.equal(
  execute(unknownSalary)
    .retainedSalaryObligations![0]
    .annualSalaryMillions,
  null
);
pass("Unknown salary obligation preserved");

const pending = eligibleFixture();
pending.dfaRecords![0].status = "on-waivers";

assert.throws(
  () => execute(pending),
  /must clear waivers/
);
pass("Premature election prevented");

const expired = eligibleFixture();
expired.currentDate = "2026-11-22";

assert.throws(
  () => execute(expired),
  /deadline has passed/
);
pass("Expired DFA deadline enforced");

assert.throws(
  () => executeOutrightFreeAgencyElection(
    eligibleFixture(), 111, "dfa-1"
  ),
  /does not own/
);
pass("Unauthorized organization prevented");

const invalidRoster = eligibleFixture();
invalidRoster.players[0].onFortyMan = true;

assert.throws(
  () => execute(invalidRoster),
  /Invalid election roster status/
);
pass("Invalid roster status rejected");

const duplicate = eligibleFixture();

duplicate.retainedSalaryObligations =
  result.retainedSalaryObligations;

assert.throws(
  () => execute(duplicate),
  /already exists/
);
pass("Duplicate salary obligation prevented");

assert.deepEqual(original, before);
pass("Original universe preserved");

const marketCandidate =
  result.freeAgentCandidates?.find(
    candidate => candidate.playerId === 100
  );

assert.ok(marketCandidate);
assert.equal(marketCandidate.availability, "available");
assert.equal(marketCandidate.formerTeam, "NYY");
assert.equal(marketCandidate.reportedSigningTeam, null);
pass("Elected player registered in free-agent market");

assert.equal(
  canSignFreeAgent(result, 100).eligible,
  true
);
pass("Elected player eligible for contract negotiations");

assert.equal(
  canSignFreeAgent(original, 100).eligible,
  false
);
pass("Player cannot negotiate before election");

const existingMarket = eligibleFixture();

existingMarket.freeAgentCandidates = [
  {
    playerId: 100,
    name: "Test Player",
    formerTeam: "BOS",
    reportedSigningTeam: "NYY",
    availability: "under-contract",
    evidence: [],
  },
  {
    playerId: 200,
    name: "Other Free Agent",
    formerTeam: null,
    reportedSigningTeam: null,
    availability: "available",
    evidence: [],
  },
];

const marketBefore = structuredClone(existingMarket);
const updatedMarket = execute(existingMarket);

assert.equal(
  updatedMarket.freeAgentCandidates!.filter(
    candidate => candidate.playerId === 100
  ).length,
  1
);
pass("Duplicate market registration prevented");

const updatedCandidate =
  updatedMarket.freeAgentCandidates!.find(
    candidate => candidate.playerId === 100
  );

assert.equal(updatedCandidate?.availability, "available");
assert.equal(updatedCandidate?.formerTeam, "NYY");
assert.equal(updatedCandidate?.reportedSigningTeam, null);
pass("Outdated candidate status replaced");

assert.deepEqual(
  updatedMarket.freeAgentCandidates!.find(
    candidate => candidate.playerId === 200
  ),
  existingMarket.freeAgentCandidates[1]
);
pass("Unrelated free-agent candidates preserved");

assert.equal(
  canSignFreeAgent(updatedMarket, 100).eligible,
  true
);
pass("Previously contracted candidate becomes eligible");

assert.deepEqual(existingMarket, marketBefore);
pass("Original free-agent market preserved");

console.log(
  "\nOUTRIGHT FREE AGENCY ELECTION EXECUTION TESTS: PASS"
);
