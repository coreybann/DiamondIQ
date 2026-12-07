import assert from "node:assert/strict";
import type {
  GMUniverse,
  GMPlayer,
  GMTeam,
} from "../../src/lib/play-gm/universeTypes";
import { activateRosterPlayer } from "../../src/lib/play-gm/activateRosterPlayer";
import { evaluateActiveRosterEligibility } from "../../src/lib/play-gm/evaluateActiveRosterEligibility";

function pass(label: string) {
  console.log(`${label}: PASS`);
}

function makePlayer(
  id: number,
  teamId: number,
  overrides: Partial<GMPlayer> = {}
): GMPlayer {
  return {
    id,
    name: `Player ${id}`,
    age: 27,
    position: "SS",
    bats: "R",
    throws: "R",
    organizationId: teamId,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
    salaryMillions: 2,
    salaryType: "simulated",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
    ...overrides,
  };
}

const players: GMPlayer[] = [
  makePlayer(100, 1),
  makePlayer(101, 2),
  makePlayer(102, 1, {
    rosterStatus: "minor-league",
    onFortyMan: false,
  }),
  makePlayer(103, 1, {
    rosterStatus: "injured",
  }),
  makePlayer(104, 1, {
    rosterStatus: "designated-for-assignment",
    onFortyMan: false,
  }),
];

const teams: GMTeam[] = Array.from(
  { length: 30 },
  (_, index) => ({
    id: index + 1,
    name: `Team ${index + 1}`,
    abbreviation: `T${index + 1}`,
    playerIds: players
      .filter(p => p.organizationId === index + 1)
      .map(p => p.id),
    payrollMillions: 100,
    payrollKnown: true,
  })
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-05T00:00:00Z",
  currentDate: "2026-12-05",
  season: 2027,
  teams,
  players,
  transactions: [],
};


import { evaluateContractExpiration } from "../../src/lib/play-gm/evaluateContractExpiration";
import { resolveContractOption } from "../../src/lib/play-gm/resolveContractOption";
import { executeContractDeparture } from "../../src/lib/play-gm/executeContractDeparture";
import { applyArbitrationSettlement } from "../../src/lib/play-gm/applyArbitrationSettlement";
import { runDailyContractLifecycle } from "../../src/lib/play-gm/runDailyContractLifecycle";
import { canSignFreeAgent } from "../../src/lib/play-gm/canSignFreeAgent";
import { loadContractPayrollConfirmations } from "../../src/lib/play-gm/loadContractPayrollConfirmations";

const original = structuredClone(universe);

const expired: GMUniverse = {
  ...universe,
  players: universe.players.map(player =>
    player.id === 100
      ? {
          ...player,
          assignmentRights: {
            majorLeagueServiceDays: 1200,
            previousCareerOutrights: null,
            priorSeasonSuperTwo: false,
          },
          contractTerms: {
            startSeason: 2025,
            endSeason: 2026,
            guaranteedYears: 2,
            annualSalaryMillions: 2,
            signedDate: "2024-12-01",
            source: "simulated-contract" as const,
          },
        }
      : player
  ),
  transactions: [
    ...universe.transactions,
    {
      id: "test-contract-signing",
      date: "2024-12-01",
      type: "signing",
      teamIds: [1],
      playerIds: [100],
      description: "Test signing",
    },
  ],
};

assert.equal(
  evaluateContractExpiration(expired, 1, 100).eligible,
  true
);
pass("Expired guaranteed contract eligible");

assert.equal(
  evaluateContractExpiration(expired, 2, 100).eligible,
  false
);
pass("Incorrect organization blocked");

assert.equal(
  loadContractPayrollConfirmations(expired).has(100),
  true
);
pass("Gameplay salary inclusion confirmed");

assert.throws(() =>
  executeContractDeparture(
    expired, 1, 100, "contract-expiration"
  )
);
pass("Unconfirmed payroll departure blocked");

const departed = executeContractDeparture(
  expired, 1, 100, "contract-expiration", true
);

const freeAgent = departed.players.find(
  player => player.id === 100
)!;

assert.equal(freeAgent.organizationId, null);
assert.equal(freeAgent.rosterStatus, "free-agent");
assert.equal(freeAgent.onFortyMan, false);
assert.equal(freeAgent.onActiveRoster, false);
pass("Expired player removed from organization");

assert.equal(
  departed.teams.find(team => team.id === 1)!
    .playerIds.includes(100),
  false
);
pass("Organization membership updated");

assert.equal(
  departed.teams.find(team => team.id === 1)!
    .payrollMillions,
  98
);
pass("Expired salary removed from payroll");

assert.equal(
  canSignFreeAgent(departed, 100).eligible,
  true
);
pass("Departing player registered in free agency");

assert.throws(() =>
  executeContractDeparture(
    departed, 1, 100, "contract-expiration", true
  )
);
pass("Duplicate departure blocked");

const optionUniverse: GMUniverse = {
  ...expired,
  players: expired.players.map(player =>
    player.id === 100
      ? {
          ...player,
          contractOption: {
            playerId: 100,
            teamId: 1,
            optionYear: 2027,
            optionType: "club" as const,
            status: "pending" as const,
            optionSalaryMillions: 4,
            buyoutMillions: 0,
            decisionDate: null,
            source: "simulated-contract",
            verified: false,
          },
        }
      : player
  ),
};

assert.equal(
  evaluateContractExpiration(optionUniverse, 1, 100)
    .eligible,
  false
);
pass("Pending option prevents expiration");

const exercised = resolveContractOption(
  optionUniverse, 1, 100, "exercise"
);

const extended = exercised.players.find(
  player => player.id === 100
)!;

assert.equal(extended.contractTerms?.endSeason, 2027);
assert.equal(extended.contractOption?.status, "exercised");
assert.equal(extended.salaryMillions, 4);
pass("Exercised option extends contract and salary");

assert.equal(
  exercised.teams.find(team => team.id === 1)!
    .payrollMillions,
  102
);
pass("Option payroll adjustment correct");

assert.throws(() =>
  resolveContractOption(
    exercised, 1, 100, "exercise"
  )
);
pass("Duplicate option exercise blocked");

const declined = resolveContractOption(
  optionUniverse, 1, 100, "decline"
);

assert.equal(
  evaluateContractExpiration(declined, 1, 100).eligible,
  true
);
pass("Declined option permits expiration");

const arbitration: GMUniverse = {
  ...universe,
  arbitrationRecords: [{
    id: "test-arbitration",
    playerId: 100,
    teamId: 1,
    season: universe.season,
    decisionDate: universe.currentDate,
    status: "settled",
    previousSalaryMillions: 2,
    projectedSalaryMillions: 4,
    teamOfferMillions: 4,
    playerRequestMillions: 4.5,
    agreedSalaryMillions: 4,
    resolutionDate: universe.currentDate,
  }],
};

assert.throws(() =>
  applyArbitrationSettlement(
    arbitration, 1, "test-arbitration"
  )
);
pass("Unconfirmed arbitration payroll blocked");

const settled = applyArbitrationSettlement(
  arbitration, 1, "test-arbitration", true
);

assert.equal(
  settled.players.find(player => player.id === 100)!
    .salaryMillions,
  4
);

assert.equal(
  settled.teams.find(team => team.id === 1)!
    .payrollMillions,
  102
);
pass("Arbitration salary and payroll updated");

assert.equal(
  applyArbitrationSettlement(
    settled, 1, "test-arbitration", true
  ),
  settled
);
pass("Duplicate arbitration payment prevented");

const daily = runDailyContractLifecycle(
  expired,
  new Set([100])
);

assert.equal(daily.summary.expirations, 1);
assert.equal(
  canSignFreeAgent(daily.universe, 100).eligible,
  true
);
pass("Daily lifecycle processes contract expiration");

const blockedDaily = runDailyContractLifecycle(expired);

assert.equal(blockedDaily.summary.expirations, 0);
assert.equal(blockedDaily.summary.requiresReview, 1);
pass("Daily lifecycle protects unconfirmed payroll");

assert.deepEqual(universe, original);
pass("Original universe remains unchanged");

console.log("ALL 20 CONTRACT LIFECYCLE CHECKS PASSED");
