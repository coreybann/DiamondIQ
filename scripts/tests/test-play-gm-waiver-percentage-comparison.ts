import assert from "node:assert/strict";
import { compareWaiverWinningPercentages } from "../../src/lib/play-gm/compareWaiverWinningPercentages";
import type { GMWaiverTeamStanding } from "../../src/lib/play-gm/waiverPriorityTypes";

function standing(
  wins: number,
  losses: number,
  season = 2026,
  teamId = 147
): GMWaiverTeamStanding {
  return { teamId, season, wins, losses };
}

const compare = compareWaiverWinningPercentages;

assert.equal(
  compare(standing(60, 102), standing(90, 72)),
  -1
);

console.log("Lower winning percentage prioritized: PASS");

assert.equal(
  compare(standing(90, 72), standing(60, 102)),
  1
);

console.log("Higher winning percentage deprioritized: PASS");

assert.equal(
  compare(standing(81, 81), standing(81, 81)),
  0
);

console.log("Identical records correctly tied: PASS");

assert.equal(
  compare(standing(40, 40), standing(81, 81)),
  0
);

console.log("Equal percentages with unequal games played tied: PASS");

assert.equal(
  compare(standing(93, 68), standing(94, 68)),
  -1
);

console.log("Unequal games played correctly compared: PASS");

assert.equal(
  compare(standing(80, 81), standing(81, 82)),
  -1
);

console.log("Rounded percentage false ties prevented: PASS");

assert.equal(
  compare(standing(0, 30), standing(1, 29)),
  -1
);

console.log("Winless organization correctly prioritized: PASS");

assert.equal(
  compare(standing(30, 0), standing(29, 1)),
  1
);

console.log("Undefeated organization correctly deprioritized: PASS");

assert.equal(
  compare(standing(30, 0), standing(40, 0)),
  0
);

console.log("Perfect winning percentages correctly tied: PASS");

assert.throws(
  () => compare(
    standing(81, 81, 2025),
    standing(81, 81, 2026)
  ),
  /different seasons/
);

console.log("Different-season comparisons rejected: PASS");

assert.throws(
  () => compare(standing(0, 0), standing(81, 81)),
  /without played games/
);

console.log("Unplayed standings rejected: PASS");

assert.throws(
  () => compare(standing(-1, 81), standing(81, 81))
);

console.log("Negative win totals rejected: PASS");

assert.throws(
  () => compare(standing(81, 80.5), standing(81, 81))
);

console.log("Fractional loss totals rejected: PASS");

assert.throws(
  () => compare(standing(NaN, 81), standing(81, 81))
);

console.log("Invalid numeric records rejected: PASS");

const first = standing(93, 68, 2026, 147);
const second = standing(94, 68, 2026, 144);

const beforeFirst = structuredClone(first);
const beforeSecond = structuredClone(second);

compare(first, second);

assert.deepEqual(first, beforeFirst);
assert.deepEqual(second, beforeSecond);

console.log("Original standings preserved: PASS");

console.log("\nWAIVER PERCENTAGE COMPARISON TESTS: PASS");
