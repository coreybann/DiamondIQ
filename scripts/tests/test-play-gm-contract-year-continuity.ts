import assert from "node:assert/strict";

import type {
  GMUniverse,
} from "../../src/lib/play-gm/universeTypes";

import {
  evaluateContractYearContinuity,
  summarizeOrganizationContractYears,
} from "../../src/lib/play-gm/evaluateContractYearContinuity";

let passed = 0;

function pass(message: string) {
  passed++;
  console.log(`${message}: PASS`);
}

type Player = GMUniverse["players"][number];

const player: Player = {
  id: 910001,
  name: "Contract Continuity Test",
  age: 30,
  position: "1B",
  bats: "R",
  throws: "R",
  organizationId: 147,
  rosterStatus: "40-man",
  onFortyMan: true,
  onActiveRoster: false,
  salaryMillions: 12.5,
  salaryType: "simulated",
  contractStatus: "guaranteed",
  contractTerms: {
    startSeason: 2027,
    endSeason: 2029,
    guaranteedYears: 3,
    annualSalaryMillions: 12.5,
    signedDate: "2026-12-01",
    source: "simulated-contract",
  },
  prospectProjectionScore: null,
  prospectDevelopmentScore: null,
};

const snapshot = structuredClone(player);

const first =
  evaluateContractYearContinuity(player, 2027);

assert.equal(first.status, "guaranteed");
assert.equal(first.remainingGuaranteedYears, 3);
assert.equal(first.remainingGuaranteedMillions, 37.5);

pass("Initial guaranteed contract commitment calculated");

const second =
  evaluateContractYearContinuity(player, 2028);

assert.equal(second.remainingGuaranteedYears, 2);
assert.equal(second.remainingGuaranteedMillions, 25);

pass("Remaining commitment decreases after season rollover");

const final =
  evaluateContractYearContinuity(player, 2029);

assert.equal(final.status, "guaranteed");
assert.equal(final.remainingGuaranteedYears, 1);
assert.equal(final.remainingGuaranteedMillions, 12.5);

pass("Final guaranteed season remains active");

const expired =
  evaluateContractYearContinuity(player, 2030);

assert.equal(expired.status, "expired");
assert.equal(expired.remainingGuaranteedYears, 0);
assert.equal(expired.remainingGuaranteedMillions, 0);

pass("Contract expires after final guaranteed season");

assert.equal(second.startSeason, 2027);
assert.equal(second.endSeason, 2029);
assert.equal(final.annualSalaryMillions, 12.5);

pass("Original contract years and annual salary remain unchanged");

const future =
  evaluateContractYearContinuity(player, 2026);

assert.equal(future.status, "future");
assert.equal(future.remainingGuaranteedYears, 3);

pass("Future contracts retain their full guaranteed commitment");

const unknown: Player = {
  ...player,
  id: 910002,
  contractTerms: undefined,
};

const unknownResult =
  evaluateContractYearContinuity(unknown, 2028);

assert.equal(unknownResult.status, "unknown");
assert.equal(unknownResult.remainingGuaranteedMillions, null);

pass("Unknown contract terms remain unknown");

const invalid: Player = {
  ...player,
  contractTerms: {
    ...player.contractTerms!,
    endSeason: 2026,
  },
};

assert.equal(
  evaluateContractYearContinuity(
    invalid,
    2028
  ).status,
  "invalid"
);

pass("Invalid contract year ranges rejected");

const invalidYears: Player = {
  ...player,
  contractTerms: {
    ...player.contractTerms!,
    guaranteedYears: 5,
  },
};

assert.equal(
  evaluateContractYearContinuity(
    invalidYears,
    2028
  ).status,
  "invalid"
);

pass("Inconsistent guaranteed contract duration detected");

const invalidSalary: Player = {
  ...player,
  contractTerms: {
    ...player.contractTerms!,
    annualSalaryMillions: -5,
  },
};

assert.equal(
  evaluateContractYearContinuity(
    invalidSalary,
    2028
  ).status,
  "invalid"
);

pass("Invalid annual salary rejected");

for (const status of [
  "pending",
  "exercised",
] as const) {
  const protectedPlayer: Player = {
    ...player,
    contractOption: {
      optionYear: 2030,
      status,
    } as NonNullable<Player["contractOption"]>,
  };

  const protectedContract =
    evaluateContractYearContinuity(
      protectedPlayer,
      2030
    );

  assert.equal(
    protectedContract.status,
    "option-protected"
  );

  assert.equal(
    protectedContract.protectedOptionYear,
    2030
  );

  assert.equal(
    protectedContract.remainingGuaranteedYears,
    0
  );

  pass(`Contract option protection: ${status}`);
}

const team: GMUniverse["teams"][number] = {
  id: 147,
  name: "New York Yankees",
  abbreviation: "NYY",
  playerIds: [player.id, unknown.id],
  payrollMillions: 25,
  payrollKnown: true,
};

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-12-01",
  currentDate: "2027-11-01",
  season: 2028,
  teams: [team],
  players: [player, unknown],
  transactions: [],
};

const summary =
  summarizeOrganizationContractYears(
    universe,
    team.id
  );

assert.equal(summary.knownCommitmentMillions, 25);
assert.equal(summary.contracts.length, 2);

pass("Organization guaranteed commitments aggregated");

assert.equal(summary.unknownContracts, 1);
assert.equal(summary.commitmentComplete, false);

pass("Partial contract commitments identified explicitly");

assert.equal(universe.teams[0].payrollMillions, 25);

pass("Contract commitment calculations do not modify payroll");

assert.throws(() =>
  summarizeOrganizationContractYears(
    universe,
    -1
  )
);

pass("Unknown organizations rejected");

assert.throws(() =>
  summarizeOrganizationContractYears(
    {
      ...universe,
      teams: [
        {
          ...team,
          playerIds: [player.id],
        },
      ],
    },
    team.id
  )
);

pass("Inconsistent organization ownership rejected");

assert.throws(() =>
  evaluateContractYearContinuity(player, 0)
);

pass("Invalid contract reference season rejected");

assert.deepEqual(
  summarizeOrganizationContractYears(
    JSON.parse(JSON.stringify(universe)),
    team.id
  ),
  summary
);

pass("Contract continuity survives save serialization");

assert.deepEqual(player, snapshot);

pass("Original player contract remains unchanged");

console.log();
console.log(`ALL ${passed} CONTRACT CONTINUITY CHECKS PASSED`);
