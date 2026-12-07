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


import { projectArbitrationSalary } from "../../src/lib/play-gm/projectArbitrationSalary";

function arbitrationPlayer(
  days: number,
  salary = 2,
  superTwo = false
) {
  return makePlayer(999, 1, {
    salaryMillions: salary,
    salaryType: "listed",
    assignmentRights: {
      majorLeagueServiceDays: days,
      previousCareerOutrights: null,
      priorSeasonSuperTwo: superTwo,
    },
  });
}

const firstYear = arbitrationPlayer(516);

const low = projectArbitrationSalary(firstYear, 0)!;
const average = projectArbitrationSalary(firstYear, 2)!;
const elite = projectArbitrationSalary(firstYear, 6)!;

assert.equal(low.arbitrationYear, 1);
pass("First-year arbitration classified correctly");

assert.ok(
  elite.projectedSalaryMillions >
  average.projectedSalaryMillions
);

assert.ok(
  average.projectedSalaryMillions >
  low.projectedSalaryMillions
);
pass("Higher performance produces higher salaries");

const secondYear = projectArbitrationSalary(
  arbitrationPlayer(688), 3
)!;

const thirdYear = projectArbitrationSalary(
  arbitrationPlayer(860), 3
)!;

assert.equal(secondYear.arbitrationYear, 2);
assert.equal(thirdYear.arbitrationYear, 3);

assert.ok(
  thirdYear.projectedSalaryMillions >
  secondYear.projectedSalaryMillions
);
pass("Later arbitration years increase market share");

const superTwoFirst = projectArbitrationSalary(
  arbitrationPlayer(450, 2, true), 3
)!;

const superTwoFourth = projectArbitrationSalary(
  arbitrationPlayer(860, 2, true), 3
)!;

assert.equal(superTwoFirst.arbitrationYear, 1);
assert.equal(superTwoFourth.arbitrationYear, 4);
pass("Four-year Super Two progression supported");

const negative = projectArbitrationSalary(
  firstYear, -2
)!;

assert.ok(negative.projectedSalaryMillions >= 2);
pass("Conservative existing salary floor enforced");

const minimum = projectArbitrationSalary(
  arbitrationPlayer(516, 0.5), 0, 0.8
)!;

assert.ok(minimum.projectedSalaryMillions >= 0.8);
pass("Configured minimum salary enforced");

assert.ok(
  elite.teamOfferMillions <=
  elite.projectedSalaryMillions
);

assert.ok(
  elite.playerRequestMillions >=
  elite.projectedSalaryMillions
);
pass("Negotiation salary range correctly ordered");

assert.equal(
  projectArbitrationSalary(
    arbitrationPlayer(300), 3
  ),
  null
);
pass("Pre-arbitration players excluded");

assert.equal(
  projectArbitrationSalary(
    arbitrationPlayer(1032), 3
  ),
  null
);
pass("Six-year service threshold excluded");

assert.equal(
  projectArbitrationSalary(
    { ...firstYear, salaryMillions: null }, 3
  ),
  null
);

assert.equal(
  projectArbitrationSalary(
    { ...firstYear, salaryType: "unknown" }, 3
  ),
  null
);
pass("Unknown salaries require review");

assert.equal(
  projectArbitrationSalary(firstYear, NaN),
  null
);

assert.equal(
  projectArbitrationSalary(firstYear, Infinity),
  null
);

assert.equal(
  projectArbitrationSalary(firstYear, 3, -1),
  null
);
pass("Invalid projection inputs rejected");

const before = structuredClone(firstYear);

projectArbitrationSalary(firstYear, 4);

assert.deepEqual(firstYear, before);
pass("Original player data unchanged");

assert.equal(elite.source, "simulated");
assert.equal(elite.modelVersion, 1);
pass("Simulated projection properly identified");

console.log("");
console.log("===== SAMPLE SALARY PROJECTIONS =====");

for (const result of [low, average, elite]) {
  console.log(
    result.projectedWar + " WAR | Projected: $" +
    result.projectedSalaryMillions.toFixed(2) +
    "M | Team: $" +
    result.teamOfferMillions.toFixed(2) +
    "M | Player: $" +
    result.playerRequestMillions.toFixed(2) + "M"
  );
}

console.log("");
console.log("ARBITRATION SALARY TESTS: PASS");
