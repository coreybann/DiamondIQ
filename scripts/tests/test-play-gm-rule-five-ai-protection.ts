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


import {
  runAIRuleFiveProtection,
  scoreAIRuleFiveProtection,
} from "../../src/lib/play-gm/runAIRuleFiveProtection";

const protectionWorld =
  structuredClone(calendarDeadline);

const protectionHumanId = poolTeam.id;
const protectionAIId = poolOtherTeam.id;

const protectionAIPlayer =
  protectionWorld.players.find(
    player => player.id === poolOtherPlayer.id
  )!;

protectionAIPlayer.age = 22;
protectionAIPlayer.prospectProjectionScore = 80;
protectionAIPlayer.prospectDevelopmentScore = 75;

const protectionHumanPlayer =
  protectionWorld.players.find(
    player => player.id === ruleFivePlayerId
  )!;

protectionHumanPlayer.age = 22;
protectionHumanPlayer.prospectProjectionScore = 90;
protectionHumanPlayer.prospectDevelopmentScore = 90;

const protectionSnapshot =
  structuredClone(protectionWorld);

assert.ok(
  scoreAIRuleFiveProtection(protectionAIPlayer) > 55
);
pass("Valuable eligible prospect receives protection priority");

const protectionResult =
  runAIRuleFiveProtection(
    protectionWorld,
    protectionHumanId
  );

assert.ok(
  protectionResult.protections.some(
    record =>
      record.playerId === protectionAIPlayer.id &&
      record.teamId === protectionAIId
  )
);
pass("AI protects valuable exposed prospect");

const protectionUpdatedPlayer =
  protectionResult.universe.players.find(
    player => player.id === protectionAIPlayer.id
  )!;

assert.equal(
  protectionUpdatedPlayer.onFortyMan,
  true
);
pass("Protected prospect added to 40-man roster");

assert.equal(
  protectionUpdatedPlayer.onActiveRoster,
  false
);
pass("Protection does not activate prospect");

assert.equal(
  protectionUpdatedPlayer.rosterStatus,
  "40-man"
);
pass("Protected prospect receives correct roster status");

assert.deepEqual(
  protectionResult.universe.players.find(
    player => player.id === protectionHumanPlayer.id
  ),
  protectionHumanPlayer
);
pass("Human organization remains under user control");

assert.ok(
  protectionResult.protections.every(
    record => record.teamId !== protectionHumanId
  )
);
pass("AI cannot protect human-controlled players");

assert.equal(
  protectionResult.universe.transactions.length,
  protectionWorld.transactions.length +
    protectionResult.protections.length
);
pass("Protection transactions recorded");

assert.deepEqual(
  protectionResult.universe.teams,
  protectionWorld.teams
);
pass("Roster protection preserves ownership and payroll");

const protectionRepeated =
  runAIRuleFiveProtection(
    protectionResult.universe,
    protectionHumanId
  );

assert.equal(
  protectionRepeated.protections.length,
  0
);
pass("Repeated execution creates no duplicate protections");

const protectionEarly =
  structuredClone(protectionWorld);

protectionEarly.currentDate = "2026-11-19";

assert.equal(
  runAIRuleFiveProtection(
    protectionEarly,
    protectionHumanId
  ).protections.length,
  0
);
pass("AI waits until protection deadline");

const protectionLate =
  structuredClone(protectionWorld);

protectionLate.currentDate = "2026-11-21";

assert.equal(
  runAIRuleFiveProtection(
    protectionLate,
    protectionHumanId
  ).protections.length,
  0
);
pass("AI cannot protect players after deadline");

const protectionLow =
  structuredClone(protectionWorld);

const protectionLowPlayer =
  protectionLow.players.find(
    player => player.id === protectionAIPlayer.id
  )!;

protectionLowPlayer.prospectProjectionScore = 10;
protectionLowPlayer.prospectDevelopmentScore = 10;

assert.ok(
  !runAIRuleFiveProtection(
    protectionLow,
    protectionHumanId
  ).protections.some(
    record => record.playerId === protectionAIPlayer.id
  )
);
pass("Low-value prospects remain exposed");

const protectionUnknown =
  structuredClone(protectionWorld);

protectionUnknown.ruleFiveProfessionalService =
  protectionUnknown.ruleFiveProfessionalService!.filter(
    record => record.playerId !== protectionAIPlayer.id
  );

assert.ok(
  !runAIRuleFiveProtection(
    protectionUnknown,
    protectionHumanId
  ).protections.some(
    record => record.playerId === protectionAIPlayer.id
  )
);
pass("Unknown eligibility prevents automatic protection");

const protectionFull =
  structuredClone(protectionWorld);

const protectionFullTeam =
  protectionFull.teams.find(
    team => team.id === protectionAIId
  )!;

let protectionRosterCount =
  protectionFull.players.filter(
    player =>
      player.organizationId === protectionAIId &&
      player.onFortyMan
  ).length;

while (protectionRosterCount < 40) {
  const added = structuredClone(protectionAIPlayer);

  added.id = 9100000 + protectionRosterCount;
  added.onFortyMan = true;
  added.onActiveRoster = false;
  added.rosterStatus = "40-man";

  protectionFull.players.push(added);
  protectionFullTeam.playerIds.push(added.id);

  protectionRosterCount++;
}

assert.ok(
  !runAIRuleFiveProtection(
    protectionFull,
    protectionHumanId
  ).protections.some(
    record => record.teamId === protectionAIId
  )
);
pass("Full 40-man roster prevents AI protection");

const protectionOneSlot =
  structuredClone(protectionFull);

const protectionRemoved =
  protectionOneSlot.players.find(
    player =>
      player.organizationId === protectionAIId &&
      player.onFortyMan
  )!;

protectionRemoved.onFortyMan = false;
protectionRemoved.onActiveRoster = false;
protectionRemoved.rosterStatus = "minor-league";

const protectionOneResult =
  runAIRuleFiveProtection(
    protectionOneSlot,
    protectionHumanId
  );

assert.equal(
  protectionOneResult.universe.players.filter(
    player =>
      player.organizationId === protectionAIId &&
      player.onFortyMan
  ).length,
  40
);
pass("AI uses available roster slot without exceeding limit");

const protectionFinal =
  structuredClone(protectionResult.universe);

protectionFinal.currentDate = "2026-11-21";

const protectionFinalized =
  synchronizeRuleFiveDraftCalendar(protectionFinal);

assert.equal(
  protectionFinalized.ruleFiveDraft!.eligibilityRecords.find(
    record => record.playerId === protectionAIPlayer.id
  )!.protected,
  true
);
pass("AI protection carries into finalized draft records");

assert.throws(() =>
  runAIRuleFiveProtection(
    protectionWorld,
    -1
  )
);
pass("Invalid human organization rejected");

assert.throws(() =>
  runAIRuleFiveProtection(
    protectionWorld,
    protectionHumanId,
    -1
  )
);
pass("Invalid protection threshold rejected");

assert.deepEqual(
  protectionWorld,
  protectionSnapshot
);
pass("AI protection preserves original universe");

console.log();
console.log(" AI RULE 5 PROTECTION: PASS");
