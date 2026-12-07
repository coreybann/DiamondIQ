import assert from "node:assert/strict";

import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";

import type {
  GMScheduledGame,
} from "../../src/lib/play-gm/gameSimulationTypes";

import type {
  GMLeaguePerformanceProfiles,
} from "../../src/lib/play-gm/loadSimulationPerformanceProfiles";

import {
  runDailyGameSimulation,
} from "../../src/lib/play-gm/runDailyGameSimulation";

function pass(label: string) {
  console.log(label + ": PASS");
}

const positions = [
  "C", "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "DH",
  "C", "OF", "SS", "1B",
  "SP", "SP", "SP", "SP", "SP",
  "RP", "RP", "RP", "RP",
  "RP", "RP", "RP", "CP",
];

const players: GMPlayer[] = [];
const teams: GMTeam[] = [];

for (let teamId = 1; teamId <= 30; teamId++) {
  const roster = positions.map(
    (position, i): GMPlayer => ({
      id: teamId * 100 + i + 1,
      name: "Player " + teamId + "-" + i,
      age: 27,
      position,
      bats: "R",
      throws: "R",
      organizationId: teamId,
      rosterStatus: "active",
      onFortyMan: true,
      onActiveRoster: true,
      salaryMillions: 1,
      salaryType: "simulated",
      contractStatus: "Under contract",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
    })
  );

  players.push(...roster);

  teams.push({
    id: teamId,
    name: "Team " + teamId,
    abbreviation: "T" + teamId,
    playerIds: roster.map(player => player.id),
    payrollMillions: 100,
    payrollKnown: true,
  });
}

function makeGame(
  id: string,
  homeTeamId: number,
  awayTeamId: number,
  date = "2027-03-25",
  gameNumber = 1
): GMScheduledGame {
  return {
    id,
    season: 2027,
    date,
    gameType: "regular-season",
    homeTeamId,
    awayTeamId,
    status: "scheduled",
    gameNumber,
    scheduledInnings: 9,
    source: "simulated",
    result: null,
  };
}

const games = Array.from(
  { length: 15 },
  (_, i) => makeGame(
    "opening-day-" + i,
    i * 2 + 1,
    i * 2 + 2
  )
);

games.push(
  makeGame("next-day", 1, 2, "2027-03-26")
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2027-03-25",
  season: 2027,
  teams,
  players,
  transactions: [],
  gameSimulation: {
    season: 2027,
    modelVersion: 1,
    scheduleSource: "simulated",
    games,
    lastSimulatedDate: null,
  },
};

const profiles: GMLeaguePerformanceProfiles = {
  sourceSeason: 2026,
  hitting: new Map(),
  pitching: new Map(),
};


import {
  evaluateMinorLeagueContractEligibility,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractEligibility";

const minorContractUniverse = structuredClone(universe);

const minorContractPlayer =
  minorContractUniverse.players[0];

const minorContractPlayerId = minorContractPlayer.id;
const minorContractTeamId =
  minorContractUniverse.teams[0].id;

for (const team of minorContractUniverse.teams) {
  team.playerIds = team.playerIds.filter(
    id => id !== minorContractPlayerId
  );
}

minorContractPlayer.organizationId = null;
minorContractPlayer.rosterStatus = "free-agent";
minorContractPlayer.onFortyMan = false;
minorContractPlayer.onActiveRoster = false;

delete minorContractPlayer.contractTerms;
delete minorContractPlayer.minorLeagueContract;


import type {
  GMMinorLeagueContractOffer,
} from "../../src/lib/play-gm/minorLeagueContractTypes";

import {
  validateMinorLeagueContractOffer,
} from "../../src/lib/play-gm/validateMinorLeagueContractOffer";

const offerMinimum = 0.8;

const validMinorOffer: GMMinorLeagueContractOffer = {
  playerId: minorContractPlayerId,
  teamId: minorContractTeamId,
  minorLeagueSalaryMillions: 0.04,
  majorLeagueSalaryMillions: offerMinimum,
  nonRosterInvitation: true,
};


import {
  evaluateMinorLeagueContractDecision,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractDecision";

import type {
  GMMinorLeagueDecisionContext,
} from "../../src/lib/play-gm/evaluateMinorLeagueContractDecision";

const decisionWorld = structuredClone(minorContractUniverse);
decisionWorld.players[0].age = 27;

const decisionContext: GMMinorLeagueDecisionContext = {
  minimumMajorLeagueSalaryMillions: offerMinimum,
  expectedMajorLeagueSalaryMillions: offerMinimum,
  competingMajorLeagueOffer: false,
};


import {
  executeMinorLeagueSigning,
} from "../../src/lib/play-gm/executeMinorLeagueSigning";

import {
  initializeSpringTraining,
} from "../../src/lib/play-gm/initializeSpringTraining";

import {
  honorMinorLeagueSpringInvitations,
} from "../../src/lib/play-gm/honorMinorLeagueSpringInvitations";

import {
  synchronizeSpringTrainingRosters,
} from "../../src/lib/play-gm/synchronizeSpringTrainingRosters";

const invitationWorld = structuredClone(decisionWorld);
invitationWorld.currentDate = "2027-02-10";

const invitationSigned = executeMinorLeagueSigning(
  invitationWorld,
  validMinorOffer,
  decisionContext
);

assert.equal(
  honorMinorLeagueSpringInvitations(invitationSigned),
  invitationSigned
);
pass("No invitation processing before camp initialization");

const invitationCamp = initializeSpringTraining(
  invitationSigned,
  "2027-02-20",
  "2027-03-24"
);

const invitationSnapshot = structuredClone(invitationCamp);

const invitationResult =
  honorMinorLeagueSpringInvitations(invitationCamp);

const invitationTeamCamp =
  invitationResult.springTraining!.camps.find(
    entry => entry.teamId === validMinorOffer.teamId
  )!;

const contractualInvitation =
  invitationTeamCamp.roster.find(
    entry => entry.playerId === validMinorOffer.playerId
  );

assert.ok(contractualInvitation);
pass("Contractual spring invitation honored");

assert.equal(
  contractualInvitation.invitationType,
  "non-roster"
);
pass("Player receives non-roster invitation");

assert.equal(
  contractualInvitation.status,
  "invited"
);
pass("Pre-camp invitation status correct");

assert.equal(
  invitationResult.players[0].onFortyMan,
  false
);
pass("Invitation preserves 40-man roster capacity");

assert.equal(
  invitationResult.players[0].onActiveRoster,
  false
);
pass("Invitation preserves active roster capacity");

assert.deepEqual(
  honorMinorLeagueSpringInvitations(invitationResult),
  invitationResult
);
pass("Repeated processing does not duplicate invitation");

const noInvitationWorld = structuredClone(invitationCamp);
noInvitationWorld.players[0].minorLeagueContract!
  .nonRosterInvitation = false;

assert.equal(
  honorMinorLeagueSpringInvitations(noInvitationWorld),
  noInvitationWorld
);
pass("Contracts without invitations remain uninvited");

const expiredInvitationWorld = structuredClone(invitationCamp);
expiredInvitationWorld.players[0].minorLeagueContract!
  .status = "expired";

assert.equal(
  honorMinorLeagueSpringInvitations(expiredInvitationWorld),
  expiredInvitationWorld
);
pass("Expired contracts do not generate invitations");

const finalizedInvitationWorld = structuredClone(invitationCamp);

finalizedInvitationWorld.springTraining!.camps.find(
  entry => entry.teamId === validMinorOffer.teamId
)!.openingDayRosterFinalized = true;

assert.equal(
  honorMinorLeagueSpringInvitations(finalizedInvitationWorld),
  finalizedInvitationWorld
);
pass("Finalized opening day roster protected");

const lateInvitationWorld = structuredClone(invitationCamp);
lateInvitationWorld.currentDate = "2027-03-25";

assert.equal(
  honorMinorLeagueSpringInvitations(lateInvitationWorld),
  lateInvitationWorld
);
pass("Invitations blocked after spring training");

const synchronizedInvitation =
  synchronizeSpringTrainingRosters(invitationCamp);

assert.ok(
  synchronizedInvitation.springTraining!.camps.find(
    entry => entry.teamId === validMinorOffer.teamId
  )!.roster.some(
    entry => entry.playerId === validMinorOffer.playerId
  )
);
pass("Roster synchronization honors contractual invitations");

assert.deepEqual(invitationCamp, invitationSnapshot);
pass("Original spring training universe remains unchanged");

console.log();
console.log("MINOR LEAGUE SPRING INVITATIONS: PASS");
