import {
  cancelDeferredElectionOnRosterReturn,
  cancelLeagueDeferredElectionsOnRosterReturn,
} from "../../src/lib/play-gm/cancelDeferredElectionOnRosterReturn";
import {
  validateDeferredElectionConfirmation,
} from "../../src/lib/play-gm/validateDeferredElectionConfirmation";

import assert from "node:assert/strict";
import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";
import {
  outrightPlayerAssignment,
} from "../../src/lib/play-gm/outrightPlayerAssignment";
import {
  evaluateDeferredOutrightElectionWindow,
} from "../../src/lib/play-gm/evaluateDeferredOutrightElectionWindow";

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


function pass(label: string) {
  console.log(`${label}: PASS`);
}

const universe = fixture();

const playerId = universe.players[0].id;
const teamId = universe.teams[0].id;
const recordId = universe.dfaRecords![0].id;

universe.players[0]
  .assignmentRights!.majorLeagueServiceDays = 516;

const assigned = outrightPlayerAssignment(
  universe,
  teamId,
  recordId,
  {
    playerId,
    dfaRecordId: recordId,
    decision: "accept-assignment",
    decisionDate: universe.currentDate,
    writtenConsent: false,
  }
);



const before = structuredClone(assigned);

const player = assigned.players[0];

assert.equal(
  cancelDeferredElectionOnRosterReturn(player),
  player
);
pass("Minor league assignment preserves pending election");

const promoted = {
  ...player,
  rosterStatus: "40-man" as const,
  onFortyMan: true,
};

const cancelled =
  cancelDeferredElectionOnRosterReturn(promoted);

assert.equal(
  cancelled.assignmentRights?.deferredOutrightElection?.status,
  "cancelled"
);
pass("Major League roster return cancels election rights");

assert.equal(
  cancelled.assignmentRights?.deferredOutrightElection?.dfaRecordId,
  recordId
);
pass("Original outright assignment history preserved");

assert.equal(
  cancelled.assignmentRights?.previousCareerOutrights,
  player.assignmentRights?.previousCareerOutrights
);
pass("Career outright count preserved");

const active = cancelDeferredElectionOnRosterReturn({
  ...player,
  rosterStatus: "active",
  onFortyMan: true,
  onActiveRoster: true,
});

assert.equal(
  active.assignmentRights?.deferredOutrightElection?.status,
  "cancelled"
);
pass("Active roster return cancels deferred election");

const reassigned = {
  ...cancelled,
  rosterStatus: "minor-league" as const,
  onFortyMan: false,
  onActiveRoster: false,
};

const evaluation =
  evaluateDeferredOutrightElectionWindow(
    {
      ...assigned,
      currentDate: "2027-10-10",
      players: [reassigned],
    },
    playerId,
    {
      season: 2027,
      seasonEndDate: "2027-10-03",
    }
  );

assert.equal(evaluation.canElect, false);
pass("Cancelled rights cannot revive after roster removal");

assert.equal(
  cancelDeferredElectionOnRosterReturn(cancelled),
  cancelled
);
pass("Repeated cancellation is idempotent");

const league = {
  ...assigned,
  players: [promoted],
};

const leagueResult =
  cancelLeagueDeferredElectionsOnRosterReturn(league);

assert.equal(
  leagueResult.players[0]
    .assignmentRights?.deferredOutrightElection?.status,
  "cancelled"
);
pass("League roster cancellation supported");

assert.equal(
  cancelLeagueDeferredElectionsOnRosterReturn(leagueResult),
  leagueResult
);
pass("Repeated league cancellation preserves state");

assert.equal(
  validateDeferredElectionConfirmation().valid,
  false
);
pass("Missing confirmation information blocks approval");

assert.equal(
  validateDeferredElectionConfirmation({
    forfeitsTerminationPay: null,
    writtenAssociationConfirmation: true,
  }).valid,
  false
);
pass("Unknown termination-pay treatment requires review");

assert.equal(
  validateDeferredElectionConfirmation({
    forfeitsTerminationPay: false,
    writtenAssociationConfirmation: false,
  }).valid,
  true
);
pass("Confirmed absence of termination-pay forfeiture supported");

assert.equal(
  validateDeferredElectionConfirmation({
    forfeitsTerminationPay: true,
    writtenAssociationConfirmation: false,
  }).valid,
  false
);
pass("Termination-pay forfeiture requires written confirmation");

assert.equal(
  validateDeferredElectionConfirmation({
    forfeitsTerminationPay: true,
    writtenAssociationConfirmation: true,
  }).valid,
  true
);
pass("Confirmed forfeiture satisfies confirmation safeguard");

assert.deepEqual(assigned, before);
assert.equal(
  promoted.assignmentRights?.deferredOutrightElection?.status,
  "pending"
);
pass("Original player and universe preserved");

console.log(
  "\nDEFERRED ELECTION SAFEGUARD TESTS: PASS"
);
