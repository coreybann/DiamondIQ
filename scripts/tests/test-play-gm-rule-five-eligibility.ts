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

const ruleFiveSnapshot =
  structuredClone(ruleFiveWorld);

function evaluateRuleFive(
  world = ruleFiveWorld
) {
  return evaluateRuleFiveEligibility(
    world,
    ruleFiveTeamId,
    ruleFivePlayerId
  );
}

assert.equal(evaluateRuleFive().eligible, true);
pass("Age-18 signing eligible after five seasons");

assert.equal(
  evaluateRuleFive().requiredProfessionalSeasons,
  5
);
pass("Younger signing service threshold correct");

assert.equal(
  isRuleFiveDraftSelectable(
    ruleFiveWorld,
    ruleFiveTeamId,
    ruleFivePlayerId
  ),
  true
);
pass("Eligible unprotected player selectable");

const ruleFiveYoung =
  structuredClone(ruleFiveWorld);

ruleFiveYoung.ruleFiveProfessionalService![0]
  .completedProfessionalSeasons = 4;

assert.equal(evaluateRuleFive(ruleFiveYoung).eligible, false);
pass("Age-18 signing ineligible after four seasons");

const ruleFiveOlder =
  structuredClone(ruleFiveWorld);

ruleFiveOlder.ruleFiveProfessionalService![0]
  .ageAtFirstProfessionalSigning = 19;

ruleFiveOlder.ruleFiveProfessionalService![0]
  .completedProfessionalSeasons = 4;

assert.equal(evaluateRuleFive(ruleFiveOlder).eligible, true);
pass("Age-19 signing eligible after four seasons");

assert.equal(
  evaluateRuleFive(ruleFiveOlder)
    .requiredProfessionalSeasons,
  4
);
pass("Older signing service threshold correct");

ruleFiveOlder.ruleFiveProfessionalService![0]
  .completedProfessionalSeasons = 3;

assert.equal(evaluateRuleFive(ruleFiveOlder).eligible, false);
pass("Age-19 signing ineligible after three seasons");

const ruleFiveProtected =
  structuredClone(ruleFiveWorld);

ruleFiveProtected.players[0].onFortyMan = true;
ruleFiveProtected.players[0].rosterStatus = "40-man";

assert.equal(
  evaluateRuleFive(ruleFiveProtected).eligible,
  true
);
pass("Protected player retains underlying service eligibility");

assert.equal(
  evaluateRuleFive(ruleFiveProtected).protected,
  true
);
pass("40-man roster protection recognized");

assert.equal(
  isRuleFiveDraftSelectable(
    ruleFiveProtected,
    ruleFiveTeamId,
    ruleFivePlayerId
  ),
  false
);
pass("Protected player cannot be selected");

const ruleFiveUnknown =
  structuredClone(ruleFiveWorld);

delete ruleFiveUnknown.ruleFiveProfessionalService;

assert.equal(
  evaluateRuleFive(ruleFiveUnknown).eligible,
  false
);
pass("Missing service information prevents exposure");

const ruleFiveIncomplete =
  structuredClone(ruleFiveWorld);

ruleFiveIncomplete.ruleFiveProfessionalService![0]
  .ageAtFirstProfessionalSigning = null;

assert.equal(
  evaluateRuleFive(ruleFiveIncomplete).eligible,
  false
);
pass("Unknown signing age prevents exposure");

const ruleFiveUnknownSource =
  structuredClone(ruleFiveWorld);

ruleFiveUnknownSource.ruleFiveProfessionalService![0]
  .source = "unknown";

assert.equal(
  evaluateRuleFive(ruleFiveUnknownSource).eligible,
  false
);
pass("Unknown service source prevents exposure");

const ruleFiveInvalid =
  structuredClone(ruleFiveWorld);

ruleFiveInvalid.ruleFiveProfessionalService![0]
  .completedProfessionalSeasons = -1;

assert.equal(
  evaluateRuleFive(ruleFiveInvalid).eligible,
  false
);
pass("Negative professional service rejected");

ruleFiveInvalid.ruleFiveProfessionalService![0]
  .completedProfessionalSeasons = 4.5;

assert.equal(
  evaluateRuleFive(ruleFiveInvalid).eligible,
  false
);
pass("Fractional professional seasons rejected");

const ruleFiveDuplicate =
  structuredClone(ruleFiveWorld);

ruleFiveDuplicate.ruleFiveProfessionalService!.push(
  structuredClone(
    ruleFiveDuplicate.ruleFiveProfessionalService![0]
  )
);

assert.equal(
  evaluateRuleFive(ruleFiveDuplicate).eligible,
  false
);
pass("Conflicting service records rejected");

const ruleFiveOtherTeam =
  ruleFiveWorld.teams.find(
    team => team.id !== ruleFiveTeamId
  )!;

assert.equal(
  evaluateRuleFiveEligibility(
    ruleFiveWorld,
    ruleFiveOtherTeam.id,
    ruleFivePlayerId
  ).eligible,
  false
);
pass("Incorrect organization rejected");

assert.equal(
  evaluateRuleFiveEligibility(
    ruleFiveWorld,
    -1,
    ruleFivePlayerId
  ).eligible,
  false
);
pass("Unknown organization rejected");

assert.equal(
  evaluateRuleFiveEligibility(
    ruleFiveWorld,
    ruleFiveTeamId,
    -1
  ).eligible,
  false
);
pass("Unknown player rejected");

const ruleFiveFreeAgent =
  structuredClone(ruleFiveWorld);

ruleFiveFreeAgent.players[0].rosterStatus = "free-agent";

assert.equal(
  evaluateRuleFive(ruleFiveFreeAgent).eligible,
  false
);
pass("Free agents excluded");

const ruleFiveDFA =
  structuredClone(ruleFiveWorld);

ruleFiveDFA.players[0].rosterStatus =
  "designated-for-assignment";

assert.equal(
  evaluateRuleFive(ruleFiveDFA).eligible,
  false
);
pass("Designated players excluded pending resolution");

assert.deepEqual(ruleFiveWorld, ruleFiveSnapshot);
pass("Eligibility evaluation preserves original universe");

console.log();
console.log("RULE 5 DRAFT ELIGIBILITY: PASS");
