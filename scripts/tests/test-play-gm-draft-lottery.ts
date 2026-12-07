import assert from "node:assert/strict";

import {
  evaluateDraftLotteryOdds,
  simulateDraftLottery,
} from "../../src/lib/play-gm/evaluateDraftLottery";

import type {
  GMDraftLotteryTeam,
} from "../../src/lib/play-gm/evaluateDraftLottery";

let checks = 0;

function pass(label: string) {
  checks++;
  console.log(label + ": PASS");
}

const teams: GMDraftLotteryTeam[] =
  Array.from(
    { length: 30 },
    (_, index) => ({
      teamId: index + 1,
      wins: 50 + index * 2,
      losses: 112 - index * 2,
      madePostseason: index >= 18,
      lotteryRestricted: false,
    })
  );

const original = structuredClone(teams);

const odds = evaluateDraftLotteryOdds(teams);

assert.equal(odds.length, 18);

pass("All 18 non-postseason organizations evaluated");

assert.ok(
  odds.every(entry => entry.teamId <= 18)
);

pass("Postseason organizations excluded");

assert.equal(odds[0].teamId, 1);
assert.equal(odds[17].teamId, 18);

pass("Lottery standings ordered by winning percentage");

assert.equal(odds[0].weight, odds[1].weight);
assert.equal(odds[1].weight, odds[2].weight);

pass("Three worst records receive equal initial weights");

assert.ok(
  odds[0].firstPickProbability >
  odds[17].firstPickProbability
);

pass("Lower winning percentages receive greater lottery odds");

assert.ok(
  Math.abs(
    odds.reduce(
      (sum, entry) =>
        sum + entry.firstPickProbability,
      0
    ) - 1
  ) < 0.000001
);

pass("Lottery probabilities normalized");

const restricted = teams.map(team =>
  team.teamId === 1
    ? { ...team, lotteryRestricted: true }
    : team
);

const restrictedOdds =
  evaluateDraftLotteryOdds(restricted);

assert.equal(restrictedOdds[0].eligible, false);
assert.equal(restrictedOdds[0].weight, 0);
assert.equal(
  restrictedOdds[0].firstPickProbability,
  0
);

assert.ok(
  restrictedOdds[1].firstPickProbability >
  odds[1].firstPickProbability
);

pass("Restricted organizations excluded and odds redistributed");

const result = simulateDraftLottery(
  2027,
  teams,
  "lottery-test"
);

assert.equal(result.winningTeamIds.length, 6);

assert.equal(
  new Set(result.winningTeamIds).size,
  6
);

pass("Six unique lottery winners selected");

assert.ok(
  result.winningTeamIds.every(
    teamId => teamId <= 18
  )
);

pass("Lottery winners satisfy postseason eligibility");

const restrictedResult = simulateDraftLottery(
  2027,
  restricted,
  "lottery-test"
);

assert.ok(
  !restrictedResult.winningTeamIds.includes(1)
);

pass("Restricted organization cannot win lottery selection");

assert.deepEqual(
  simulateDraftLottery(
    2027,
    teams,
    "lottery-test"
  ),
  result
);

pass("Lottery results reproducible from franchise seed");

assert.deepEqual(
  simulateDraftLottery(
    2027,
    [...teams].reverse(),
    "lottery-test"
  ),
  result
);

pass("Lottery independent of input organization ordering");

const firstPickCounts = new Map<number, number>();

for (let index = 0; index < 10000; index++) {
  const trial = simulateDraftLottery(
    2027,
    teams,
    "lottery-trial-" + index
  );

  const winner = trial.winningTeamIds[0];

  firstPickCounts.set(
    winner,
    (firstPickCounts.get(winner) ?? 0) + 1
  );
}

for (const entry of odds) {
  const observed =
    (firstPickCounts.get(entry.teamId) ?? 0)
    / 10000;

  assert.ok(
    Math.abs(
      observed - entry.firstPickProbability
    ) < 0.025
  );
}

pass("10,000 lottery simulations validate weighted probabilities");

assert.throws(() =>
  evaluateDraftLotteryOdds(teams.slice(0, 29))
);

assert.throws(() =>
  evaluateDraftLotteryOdds([
    ...teams.slice(0, 29),
    teams[0],
  ])
);

assert.throws(() =>
  evaluateDraftLotteryOdds(
    teams.map(team => ({
      ...team,
      madePostseason: false,
    }))
  )
);

assert.throws(() =>
  evaluateDraftLotteryOdds(
    teams.map(team => ({
      ...team,
      lotteryRestricted: true,
    }))
  )
);

assert.throws(() =>
  simulateDraftLottery(2022, teams, "test")
);

assert.throws(() =>
  simulateDraftLottery(2027, teams, "")
);

pass("Invalid lottery requests rejected");

assert.equal(result.source, "simulated");
assert.equal(result.season, 2027);

assert.deepEqual(teams, original);

pass("Lottery source identified and original standings preserved");

console.log(
  "Lottery selections:",
  result.winningTeamIds.join(", ")
);

console.log(
  "Highest first-pick probability:",
  (odds[0].firstPickProbability * 100).toFixed(2) + "%"
);

console.log(
  "ALL " + checks + " DRAFT LOTTERY CHECKS PASSED"
);
