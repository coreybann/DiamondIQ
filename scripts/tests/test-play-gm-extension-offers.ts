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
  getEarliestExtensionStartSeason,
  validateContractExtensionOffer,
  type GMContractExtensionProposal,
} from "../../src/lib/play-gm/validateContractExtensionOffer";

const offerWorld = structuredClone(extensionWorld);

delete offerWorld.players[0].contractTerms;
delete offerWorld.players[0].contractOption;
offerWorld.contractExtensionOffers = [];

const validExtensionOffer: GMContractExtensionProposal = {
  playerId: extensionPlayerId,
  teamId: extensionTeamId,
  startSeason: offerWorld.season + 1,
  years: 5,
  annualSalaryMillions: 15,
};

const offerSnapshot = structuredClone(offerWorld);

assert.doesNotThrow(() =>
  validateContractExtensionOffer(
    offerWorld,
    validExtensionOffer
  )
);
pass("Valid extension offer accepted");

assert.equal(
  getEarliestExtensionStartSeason(
    offerWorld,
    extensionPlayerId
  ),
  offerWorld.season + 1
);
pass("Team-controlled player receives future start season");

const invalidOffers: {
  label: string;
  changes: Partial<GMContractExtensionProposal>;
}[] = [
  {
    label: "Zero-year extension rejected",
    changes: { years: 0 },
  },
  {
    label: "Excessive contract length rejected",
    changes: { years: 16 },
  },
  {
    label: "Fractional contract length rejected",
    changes: { years: 2.5 },
  },
  {
    label: "Below-minimum salary rejected",
    changes: { annualSalaryMillions: 0.5 },
  },
  {
    label: "Negative salary rejected",
    changes: { annualSalaryMillions: -5 },
  },
  {
    label: "Nonfinite salary rejected",
    changes: { annualSalaryMillions: Infinity },
  },
  {
    label: "Current-season extension rejected",
    changes: { startSeason: offerWorld.season },
  },
  {
    label: "Unnecessary contract gap rejected",
    changes: { startSeason: offerWorld.season + 3 },
  },
  {
    label: "Fractional start season rejected",
    changes: { startSeason: offerWorld.season + 1.5 },
  },
  {
    label: "Invalid player rejected",
    changes: { playerId: -1 },
  },
  {
    label: "Unauthorized organization rejected",
    changes: {
      teamId: offerWorld.teams.find(
        team => team.id !== extensionTeamId
      )!.id,
    },
  },
];

for (const entry of invalidOffers) {
  assert.throws(() =>
    validateContractExtensionOffer(
      offerWorld,
      {
        ...validExtensionOffer,
        ...entry.changes,
      }
    )
  );

  pass(entry.label);
}

const guaranteedWorld = structuredClone(offerWorld);

guaranteedWorld.players[0].contractTerms = {
  startSeason: guaranteedWorld.season,
  endSeason: guaranteedWorld.season + 2,
  guaranteedYears: 3,
  annualSalaryMillions: 10,
  signedDate: guaranteedWorld.currentDate,
  source: "simulated-contract",
};

assert.equal(
  getEarliestExtensionStartSeason(
    guaranteedWorld,
    extensionPlayerId
  ),
  guaranteedWorld.season + 3
);
pass("Existing guaranteed years protected");

assert.throws(() =>
  validateContractExtensionOffer(
    guaranteedWorld,
    validExtensionOffer
  )
);
pass("Overlapping guaranteed contract rejected");

assert.doesNotThrow(() =>
  validateContractExtensionOffer(
    guaranteedWorld,
    {
      ...validExtensionOffer,
      startSeason: guaranteedWorld.season + 3,
    }
  )
);
pass("Extension after guaranteed contract accepted");

const committedWorld = structuredClone(offerWorld);

committedWorld.contractExtensionOffers = [{
  ...validExtensionOffer,
  id: "accepted-extension",
  modelVersion: 1,
  offeredDate: committedWorld.currentDate,
  decisionDate: committedWorld.currentDate,
  status: "accepted",
}];

assert.equal(
  getEarliestExtensionStartSeason(
    committedWorld,
    extensionPlayerId
  ),
  validExtensionOffer.startSeason +
    validExtensionOffer.years
);
pass("Previously accepted extension years protected");

assert.throws(() =>
  validateContractExtensionOffer(
    committedWorld,
    validExtensionOffer
  )
);
pass("Overlapping accepted extension rejected");

const pendingWorld = structuredClone(committedWorld);

pendingWorld.contractExtensionOffers![0].status =
  "pending";

assert.throws(() =>
  validateContractExtensionOffer(
    pendingWorld,
    validExtensionOffer
  )
);
pass("Duplicate pending negotiation rejected");

assert.doesNotThrow(() =>
  validateContractExtensionOffer(
    offerWorld,
    {
      ...validExtensionOffer,
      years: 1,
      annualSalaryMillions: 0.8,
    }
  )
);
pass("Minimum valid contract accepted");

assert.doesNotThrow(() =>
  validateContractExtensionOffer(
    offerWorld,
    {
      ...validExtensionOffer,
      years: 15,
    }
  )
);
pass("Maximum permitted contract length accepted");

assert.throws(() =>
  validateContractExtensionOffer(
    offerWorld,
    validExtensionOffer,
    0
  )
);
pass("Invalid minimum salary configuration rejected");

assert.deepEqual(offerWorld, offerSnapshot);
pass("Validation preserves original universe");

console.log();
console.log("CONTRACT EXTENSION OFFERS: PASS");
