import assert from "node:assert/strict";
import { evaluateWaiverTeamStanding } from "../../src/lib/play-gm/evaluateWaiverTeamStanding";

const standing = {
  teamId: 147,
  season: 2026,
  wins: 100,
  losses: 62,
};

const before = structuredClone(standing);

const evaluated = evaluateWaiverTeamStanding(standing);

assert.equal(evaluated.gamesPlayed, 162);
assert.equal(evaluated.winningPercentage, 100 / 162);
assert.equal(evaluated.hasPlayedGames, true);

console.log("Standard winning percentage calculated: PASS");

const losing = evaluateWaiverTeamStanding({
  ...standing,
  wins: 60,
  losses: 102,
});

assert.equal(losing.winningPercentage, 60 / 162);

console.log("Losing record calculated correctly: PASS");

const even = evaluateWaiverTeamStanding({
  ...standing,
  wins: 81,
  losses: 81,
});

assert.equal(even.winningPercentage, 0.5);

console.log("Even record calculated correctly: PASS");

const undefeated = evaluateWaiverTeamStanding({
  ...standing,
  wins: 10,
  losses: 0,
});

assert.equal(undefeated.winningPercentage, 1);

console.log("Undefeated record calculated correctly: PASS");

const winless = evaluateWaiverTeamStanding({
  ...standing,
  wins: 0,
  losses: 10,
});

assert.equal(winless.winningPercentage, 0);

console.log("Winless record calculated correctly: PASS");

const unplayed = evaluateWaiverTeamStanding({
  ...standing,
  wins: 0,
  losses: 0,
});

assert.equal(unplayed.gamesPlayed, 0);
assert.equal(unplayed.winningPercentage, null);
assert.equal(unplayed.hasPlayedGames, false);

console.log("Unplayed season handled correctly: PASS");

const partial = evaluateWaiverTeamStanding({
  ...standing,
  wins: 15,
  losses: 12,
});

assert.equal(partial.gamesPlayed, 27);
assert.equal(partial.winningPercentage, 15 / 27);

console.log("Partial season standings supported: PASS");

const precision = evaluateWaiverTeamStanding({
  ...standing,
  wins: 82,
  losses: 80,
});

assert.equal(
  precision.winningPercentage,
  82 / 162
);

assert.notEqual(
  precision.winningPercentage,
  0.506
);

console.log("Full winning percentage precision preserved: PASS");

const invalidCases = [
  [{ teamId: 0 }, /Invalid standings organization ID/],
  [{ teamId: 1.5 }, /Invalid standings organization ID/],
  [{ season: 1800 }, /Invalid standings season/],
  [{ season: 2026.5 }, /Invalid standings season/],
  [{ wins: -1 }, /Invalid standings win total/],
  [{ wins: 10.5 }, /Invalid standings win total/],
  [{ wins: NaN }, /Invalid standings win total/],
  [{ losses: -1 }, /Invalid standings loss total/],
  [{ losses: 10.5 }, /Invalid standings loss total/],
  [{ losses: Infinity }, /Invalid standings loss total/],
  [
    {
      wins: Number.MAX_SAFE_INTEGER,
      losses: 1,
    },
    /Invalid standings games played/,
  ],
] as const;

for (const [override, expected] of invalidCases) {
  assert.throws(
    () => evaluateWaiverTeamStanding({
      ...standing,
      ...override,
    }),
    expected
  );

  console.log(
    `Invalid standings rejected (${JSON.stringify(override)}): PASS`
  );
}

assert.deepEqual(standing, before);

console.log("Original standings preserved: PASS");

console.log("\nSTANDINGS COMPARISON");

console.table([
  evaluated,
  losing,
  even,
  undefeated,
  winless,
  unplayed,
  partial,
  precision,
]);

console.log("\nWAIVER STANDINGS TESTS: PASS");
