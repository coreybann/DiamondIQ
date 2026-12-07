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
  evaluateContractExtensionEligibility,
} from "../../src/lib/play-gm/evaluateContractExtensionEligibility";

const extensionWorld = structuredClone(universe);
const extensionPlayer = extensionWorld.players[0];
const extensionPlayerId = extensionPlayer.id;
const extensionTeamId = extensionPlayer.organizationId!;

extensionPlayer.onFortyMan = true;
extensionPlayer.onActiveRoster = true;
extensionPlayer.rosterStatus = "active";


import {
  evaluateRuleFiveEligibility,
  isRuleFiveDraftSelectable,
} from "../../src/lib/play-gm/evaluateRuleFiveEligibility";

const ruleFiveWorld = structuredClone(extensionWorld);

const ruleFivePlayer = ruleFiveWorld.players[0];
const ruleFivePlayerId = ruleFivePlayer.id;
const ruleFiveTeamId = ruleFivePlayer.organizationId!;

ruleFivePlayer.onFortyMan = false;
ruleFivePlayer.onActiveRoster = false;
ruleFivePlayer.rosterStatus = "minor-league";

ruleFiveWorld.ruleFiveProfessionalService = [{
  playerId: ruleFivePlayerId,
  firstProfessionalSigningDate: "2022-07-01",
  ageAtFirstProfessionalSigning: 18,
  completedProfessionalSeasons: 5,
  source: "simulated",
}];


import {
  buildRuleFiveOrganizationPool,
  buildRuleFiveLeaguePools,
  getRuleFiveAvailablePlayers,
} from "../../src/lib/play-gm/buildRuleFivePlayerPools";

const poolWorld = structuredClone(ruleFiveWorld);

const poolTeam = poolWorld.teams.find(
  team => team.id === ruleFiveTeamId
)!;

const poolOtherTeam = poolWorld.teams.find(
  team => team.id !== ruleFiveTeamId
)!;

const poolProtectedPlayer = poolWorld.players.find(
  player =>
    player.organizationId === poolTeam.id &&
    player.id !== ruleFivePlayerId
)!;

poolProtectedPlayer.onFortyMan = true;

const poolIneligiblePlayer = poolWorld.players.find(
  player =>
    player.organizationId === poolTeam.id &&
    player.id !== ruleFivePlayerId &&
    player.id !== poolProtectedPlayer.id
)!;

poolIneligiblePlayer.onFortyMan = false;
poolIneligiblePlayer.onActiveRoster = false;
poolIneligiblePlayer.rosterStatus = "minor-league";

poolWorld.ruleFiveProfessionalService!.push({
  playerId: poolIneligiblePlayer.id,
  firstProfessionalSigningDate: "2026-07-01",
  ageAtFirstProfessionalSigning: 18,
  completedProfessionalSeasons: 1,
  source: "simulated",
});

const poolUnknownPlayer = poolWorld.players.find(
  player =>
    player.organizationId === poolTeam.id &&
    ![
      ruleFivePlayerId,
      poolProtectedPlayer.id,
      poolIneligiblePlayer.id,
    ].includes(player.id)
)!;

poolUnknownPlayer.onFortyMan = false;
poolUnknownPlayer.onActiveRoster = false;
poolUnknownPlayer.rosterStatus = "minor-league";

const poolOtherPlayer = poolWorld.players.find(
  player => player.organizationId === poolOtherTeam.id
)!;

poolOtherPlayer.onFortyMan = false;
poolOtherPlayer.onActiveRoster = false;
poolOtherPlayer.rosterStatus = "minor-league";

poolWorld.ruleFiveProfessionalService!.push({
  playerId: poolOtherPlayer.id,
  firstProfessionalSigningDate: "2021-07-01",
  ageAtFirstProfessionalSigning: 19,
  completedProfessionalSeasons: 5,
  source: "simulated",
});


import {
  createSimulatedRuleFiveCalendar,
  validateRuleFiveCalendar,
  initializeRuleFiveDraftCalendar,
  synchronizeRuleFiveDraftCalendar,
  isRuleFiveProtectionPeriodOpen,
  isRuleFiveDraftDay,
} from "../../src/lib/play-gm/ruleFiveDraftCalendar";

const calendarWorld = structuredClone(poolWorld);

calendarWorld.season = 2027;
calendarWorld.currentDate = "2026-10-28";

delete calendarWorld.ruleFiveDraft;

const calendarSnapshot =
  structuredClone(calendarWorld);

const ruleFiveCalendar =
  createSimulatedRuleFiveCalendar(2027);

assert.equal(
  ruleFiveCalendar.protectionPeriodStart,
  "2026-11-01"
);
pass("Protection period assigned to correct offseason");

assert.equal(
  ruleFiveCalendar.protectionDeadline,
  "2026-11-20"
);
pass("Protection deadline generated");

assert.equal(
  ruleFiveCalendar.draftDate,
  "2026-12-09"
);
pass("Simulated December draft date generated");

validateRuleFiveCalendar(ruleFiveCalendar);
pass("Generated calendar passes validation");

const calendarInitialized =
  initializeRuleFiveDraftCalendar(calendarWorld);

assert.equal(
  calendarInitialized.ruleFiveDraft!.status,
  "scheduled"
);
pass("Draft initialized before protection period");

assert.equal(
  isRuleFiveProtectionPeriodOpen(calendarInitialized),
  false
);
pass("Protection period cannot open prematurely");

assert.deepEqual(
  initializeRuleFiveDraftCalendar(calendarInitialized),
  calendarInitialized
);
pass("Repeated initialization preserves existing draft");

const calendarNovember =
  structuredClone(calendarInitialized);

calendarNovember.currentDate = "2026-11-01";

const calendarOpened =
  synchronizeRuleFiveDraftCalendar(calendarNovember);

assert.equal(
  calendarOpened.ruleFiveDraft!.status,
  "protection-period"
);
pass("Protection period opens on scheduled date");

assert.equal(
  isRuleFiveProtectionPeriodOpen(calendarOpened),
  true
);
pass("Roster protection permitted during protection period");

const calendarDeadline =
  structuredClone(calendarOpened);

calendarDeadline.currentDate = "2026-11-20";

assert.equal(
  isRuleFiveProtectionPeriodOpen(calendarDeadline),
  true
);
pass("Protection permitted through deadline date");

assert.equal(
  synchronizeRuleFiveDraftCalendar(calendarDeadline)
    .ruleFiveDraft!.status,
  "protection-period"
);
pass("Deadline day remains open for protection");

const calendarFinalize =
  structuredClone(calendarDeadline);

calendarFinalize.currentDate = "2026-11-21";

const calendarReady =
  synchronizeRuleFiveDraftCalendar(calendarFinalize);

assert.equal(
  calendarReady.ruleFiveDraft!.status,
  "ready"
);
pass("Protection records finalized after deadline");

assert.equal(
  calendarReady.ruleFiveDraft!.eligibilityRecords.length,
  calendarReady.teams.reduce(
    (total, team) => total + team.playerIds.length,
    0
  )
);
pass("Finalized eligibility includes all organization players");

assert.equal(
  isRuleFiveProtectionPeriodOpen(calendarReady),
  false
);
pass("Protection period closes after deadline");

assert.equal(
  isRuleFiveDraftDay(calendarReady),
  false
);
pass("Draft cannot begin before scheduled date");

const calendarDraftDay =
  structuredClone(calendarReady);

calendarDraftDay.currentDate =
  ruleFiveCalendar.draftDate;

assert.equal(
  isRuleFiveDraftDay(calendarDraftDay),
  true
);
pass("Draft activity permitted on scheduled draft day");


import {
  buildRuleFiveDraftOrder,
  initializeRuleFiveDraft,
  getCurrentRuleFiveDraftPick,
} from "../../src/lib/play-gm/initializeRuleFiveDraft";

const orderWorld =
  structuredClone(calendarDraftDay);

const orderStandings = orderWorld.teams
  .map((team, index) => ({
    teamId: team.id,
    wins: 60 + index,
    losses: 102 - index,
  }))
  .reverse();

const orderSnapshot =
  structuredClone(orderWorld);

const ruleFiveOrder =
  buildRuleFiveDraftOrder(
    orderWorld,
    orderStandings
  );

assert.equal(ruleFiveOrder.length, 30);
pass("Draft order includes all 30 organizations");

assert.equal(new Set(ruleFiveOrder).size, 30);
pass("Every organization appears once in initial round");

assert.equal(
  ruleFiveOrder[0],
  orderWorld.teams[0].id
);
pass("Worst regular-season record selects first");

assert.equal(
  ruleFiveOrder[29],
  orderWorld.teams[29].id
);
pass("Best regular-season record selects last");

const orderTiedStandings =
  orderStandings.map(standing => ({
    ...standing,
    wins: 81,
    losses: 81,
  }));

assert.deepEqual(
  buildRuleFiveDraftOrder(
    orderWorld,
    orderTiedStandings
  ),
  orderWorld.teams
    .map(team => team.id)
    .sort((a, b) => a - b)
);
pass("Tied records receive deterministic ordering");

const orderPercentageStandings =
  structuredClone(orderStandings);

orderPercentageStandings[0].wins = 40;
orderPercentageStandings[0].losses = 10;

orderPercentageStandings[1].wins = 50;
orderPercentageStandings[1].losses = 100;

assert.equal(
  buildRuleFiveDraftOrder(
    orderWorld,
    orderPercentageStandings
  )[0],
  orderPercentageStandings[1].teamId
);
pass("Draft order uses winning percentage");

const orderInitialized =
  initializeRuleFiveDraft(
    orderWorld,
    orderStandings
  );

assert.equal(
  orderInitialized.ruleFiveDraft!.status,
  "in-progress"
);
pass("Draft enters active selection phase");

assert.equal(
  orderInitialized.ruleFiveDraft!.picks.length,
  30
);
pass("Initial round creates 30 selection slots");

assert.ok(
  orderInitialized.ruleFiveDraft!.picks.every(
    pick =>
      pick.status === "pending" &&
      pick.playerId === null &&
      pick.originalOrganizationId === null
  )
);
pass("All selection slots initialized as pending");

assert.equal(
  new Set(
    orderInitialized.ruleFiveDraft!.picks.map(
      pick => pick.id
    )
  ).size,
  30
);
pass("Selection identifiers are unique");

assert.equal(
  orderInitialized.ruleFiveDraft!.currentSelectionNumber,
  1
);
pass("Draft begins with first selection");

assert.equal(
  getCurrentRuleFiveDraftPick(
    orderInitialized
  )!.teamId,
  ruleFiveOrder[0]
);
pass("Current selecting organization identified");

assert.equal(
  getCurrentRuleFiveDraftPick(orderWorld),
  null
);
pass("Inactive draft has no current selection");

assert.deepEqual(
  initializeRuleFiveDraft(
    orderInitialized,
    orderStandings
  ),
  orderInitialized
);
pass("Repeated initialization preserves draft state");

assert.deepEqual(
  orderInitialized.ruleFiveDraft!.eligibilityRecords,
  orderWorld.ruleFiveDraft!.eligibilityRecords
);
pass("Finalized eligibility records preserved");

assert.throws(() =>
  initializeRuleFiveDraft(
    calendarReady,
    orderStandings
  )
);
pass("Premature draft initialization rejected");

const orderLateWorld =
  structuredClone(orderWorld);

orderLateWorld.currentDate = "2026-12-10";

assert.throws(() =>
  initializeRuleFiveDraft(
    orderLateWorld,
    orderStandings
  )
);
pass("Late draft initialization rejected");

assert.throws(() =>
  buildRuleFiveDraftOrder(
    orderWorld,
    orderStandings.slice(1)
  )
);
pass("Incomplete league standings rejected");

const orderDuplicate =
  structuredClone(orderStandings);

orderDuplicate[0].teamId =
  orderDuplicate[1].teamId;

assert.throws(() =>
  buildRuleFiveDraftOrder(
    orderWorld,
    orderDuplicate
  )
);
pass("Duplicate standings organization rejected");

const orderInvalidRecord =
  structuredClone(orderStandings);

orderInvalidRecord[0].wins = -1;

assert.throws(() =>
  buildRuleFiveDraftOrder(
    orderWorld,
    orderInvalidRecord
  )
);
pass("Invalid standings record rejected");

const orderUnknownTeam =
  structuredClone(orderStandings);

orderUnknownTeam[0].teamId = -1;

assert.throws(() =>
  buildRuleFiveDraftOrder(
    orderWorld,
    orderUnknownTeam
  )
);
pass("Unknown standings organization rejected");


import {
  validateRuleFiveDraftSelection,
} from "../../src/lib/play-gm/validateRuleFiveDraftSelection";

const selectionWorld =
  structuredClone(orderInitialized);

const selectionTeamId =
  getCurrentRuleFiveDraftPick(selectionWorld)!.teamId;

const selectionPlayer = selectionWorld.players.find(
  player =>
    player.organizationId !== null &&
    player.organizationId !== selectionTeamId
)!;

const selectionPlayerId = selectionPlayer.id;
const selectionOriginalTeamId =
  selectionPlayer.organizationId!;

selectionPlayer.onFortyMan = false;
selectionPlayer.onActiveRoster = false;
selectionPlayer.rosterStatus = "minor-league";

selectionWorld.ruleFiveProfessionalService =
  (selectionWorld.ruleFiveProfessionalService ?? [])
    .filter(record =>
      record.playerId !== selectionPlayerId
    );

selectionWorld.ruleFiveProfessionalService.push({
  playerId: selectionPlayerId,
  firstProfessionalSigningDate: "2020-07-01",
  ageAtFirstProfessionalSigning: 18,
  completedProfessionalSeasons: 7,
  source: "simulated",
});

selectionWorld.ruleFiveDraft!.eligibilityRecords =
  selectionWorld.ruleFiveDraft!.eligibilityRecords.filter(
    record => record.playerId !== selectionPlayerId
  );

selectionWorld.ruleFiveDraft!.eligibilityRecords.push({
  playerId: selectionPlayerId,
  organizationId: selectionOriginalTeamId,
  eligible: true,
  protected: false,
  requiredProfessionalSeasons: 5,
  completedProfessionalSeasons: 7,
  reason: "Eligible and exposed.",
});


import {
  executeRuleFiveDraftSelection,
  passRuleFiveDraftSelection,
} from "../../src/lib/play-gm/executeRuleFiveDraftSelection";

const executionWorld =
  structuredClone(selectionWorld);

const executionPlayer =
  executionWorld.players.find(
    player => player.id === selectionPlayerId
  )!;

executionPlayer.salaryMillions = null;
executionPlayer.salaryType = "unknown";

delete executionPlayer.contractTerms;
delete executionPlayer.contractOption;
delete executionPlayer.minorLeagueContract;

const executionSnapshot =
  structuredClone(executionWorld);

const executionPayroll =
  executionWorld.teams.find(
    team => team.id === selectionTeamId
  )!.payrollMillions;

const executionOriginalPayroll =
  executionWorld.teams.find(
    team => team.id === selectionOriginalTeamId
  )!.payrollMillions;

const executionResult =
  executeRuleFiveDraftSelection(
    executionWorld,
    selectionTeamId,
    selectionPlayerId
  );

const draftedPlayer =
  executionResult.players.find(
    player => player.id === selectionPlayerId
  )!;

assert.equal(
  draftedPlayer.organizationId,
  selectionTeamId
);
pass("Selected player transferred to receiving organization");

assert.ok(
  !executionResult.teams.find(
    team => team.id === selectionOriginalTeamId
  )!.playerIds.includes(selectionPlayerId)
);
pass("Player removed from original organization");

assert.ok(
  executionResult.teams.find(
    team => team.id === selectionTeamId
  )!.playerIds.includes(selectionPlayerId)
);
pass("Player added to receiving organization");

assert.equal(draftedPlayer.onFortyMan, true);
pass("Selected player added to 40-man roster");

assert.equal(draftedPlayer.onActiveRoster, false);
pass("Offseason selection does not occupy active roster");

assert.equal(draftedPlayer.rosterStatus, "40-man");
pass("Selected player receives correct roster status");

assert.equal(draftedPlayer.salaryMillions, 0.8);
pass("Simulated MLB salary assigned");

assert.equal(
  draftedPlayer.contractTerms?.startSeason,
  executionWorld.season
);
pass("MLB contract begins in upcoming championship season");

assert.equal(
  executionResult.teams.find(
    team => team.id === selectionTeamId
  )!.payrollMillions,
  Number((executionPayroll + 0.8).toFixed(3))
);
pass("Receiving payroll includes new MLB salary");

assert.equal(
  executionResult.teams.find(
    team => team.id === selectionOriginalTeamId
  )!.payrollMillions,
  executionOriginalPayroll
);
pass("Original MLB payroll remains unchanged");

const executionObligation =
  executionResult.ruleFiveRosterObligations!.find(
    record => record.playerId === selectionPlayerId
  )!;

assert.equal(executionObligation.status, "active");
pass("Persistent roster retention obligation created");

assert.equal(
  executionObligation.selectionFeeMillions,
  0.1
);
pass("100000 dollar acquisition fee recorded");

assert.equal(
  executionObligation.returnFeeMillions,
  0.05
);
pass("50000 dollar potential return fee recorded");

assert.equal(
  executionObligation.requiredActiveRosterDays,
  90
);
pass("Minimum active roster service requirement recorded");

assert.equal(
  executionObligation.accumulatedActiveRosterDays,
  0
);
pass("Active roster service begins at zero");

assert.equal(
  executionObligation.originalOrganizationId,
  selectionOriginalTeamId
);
pass("Original organization retained for return rights");

assert.equal(
  executionResult.ruleFiveDraft!.picks[0].status,
  "selected"
);
pass("Draft selection recorded");

assert.equal(
  executionResult.ruleFiveDraft!.currentSelectionNumber,
  2
);
pass("Draft advances to next organization");

assert.equal(
  executionResult.transactions.length,
  executionWorld.transactions.length + 1
);
pass("Rule 5 transaction recorded");

assert.throws(() =>
  executeRuleFiveDraftSelection(
    executionResult,
    selectionTeamId,
    selectionPlayerId
  )
);
pass("Duplicate selection rejected");

assert.throws(() =>
  executeRuleFiveDraftSelection(
    executionWorld,
    selectionTeamId,
    selectionPlayerId,
    -1
  )
);
pass("Invalid MLB salary rejected");

assert.throws(() =>
  passRuleFiveDraftSelection(
    executionWorld,
    selectionOriginalTeamId
  )
);
pass("Out-of-order pass rejected");

const executionPass =
  passRuleFiveDraftSelection(
    executionWorld,
    selectionTeamId
  );

assert.equal(
  executionPass.ruleFiveDraft!.picks[0].status,
  "passed"
);
pass("Organization can pass on selection");

assert.deepEqual(
  executionPass.players,
  executionWorld.players
);
pass("Passing does not modify player rosters");

let executionSecondRound = executionResult;

for (let index = 0; index < 29; index++) {
  const current =
    getCurrentRuleFiveDraftPick(
      executionSecondRound
    )!;

  executionSecondRound =
    passRuleFiveDraftSelection(
      executionSecondRound,
      current.teamId
    );
}

assert.equal(
  executionSecondRound.ruleFiveDraft!.picks.length,
  31
);
pass("Additional round generated for remaining organization");

assert.equal(
  getCurrentRuleFiveDraftPick(
    executionSecondRound
  )!.teamId,
  selectionTeamId
);
pass("Organizations that passed excluded from later rounds");

const executionCompleted =
  passRuleFiveDraftSelection(
    executionSecondRound,
    selectionTeamId
  );

assert.equal(
  executionCompleted.ruleFiveDraft!.status,
  "completed"
);
pass("Draft completes when remaining organizations pass");

assert.equal(
  executionCompleted.ruleFiveDraft!.completedDate,
  executionWorld.currentDate
);
pass("Draft completion date recorded");

assert.deepEqual(
  executionWorld,
  executionSnapshot
);
pass("Selection execution preserves original universe");

console.log();
console.log("RULE 5 DRAFT EXECUTION: PASS");
