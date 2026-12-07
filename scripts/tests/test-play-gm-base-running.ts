import assert from "node:assert/strict";

import {
  createEmptyBaseOutState,
  applyPlateAppearanceOutcome,
  type GMBaseOutState,
} from "../../src/lib/play-gm/applyPlateAppearanceOutcome";

function pass(label: string) {
  console.log(label + ": PASS");
}

const empty = createEmptyBaseOutState();

assert.deepEqual(empty, {
  outs: 0,
  bases: [null, null, null],
});

pass("Empty inning initialized");

const single = applyPlateAppearanceOutcome(
  empty, 10, "single"
);

assert.deepEqual(single.state.bases, [10, null, null]);
assert.equal(single.runsScored, 0);

pass("Single places batter on first");

const loaded: GMBaseOutState = {
  outs: 1,
  bases: [11, 12, 13],
};

const walk = applyPlateAppearanceOutcome(
  loaded, 10, "walk"
);

assert.deepEqual(walk.state.bases, [10, 11, 12]);
assert.deepEqual(walk.scoringPlayerIds, [13]);
assert.equal(walk.runsBattedIn, 1);

pass("Bases-loaded walk forces in a run");

const unforced = applyPlateAppearanceOutcome(
  { outs: 0, bases: [null, 12, 13] },
  10,
  "walk"
);

assert.deepEqual(unforced.state.bases, [10, 12, 13]);
assert.equal(unforced.runsScored, 0);

pass("Unforced runners remain on their bases");

const hbp = applyPlateAppearanceOutcome(
  loaded, 10, "hit-by-pitch"
);

assert.deepEqual(hbp, walk);

pass("Hit-by-pitch applies forced advancement");

const loadedSingle = applyPlateAppearanceOutcome(
  loaded, 10, "single"
);

assert.equal(loadedSingle.runsScored, 1);
assert.deepEqual(
  loadedSingle.state.bases,
  [10, 11, 12]
);

pass("Single advances all runners one base");

const double = applyPlateAppearanceOutcome(
  loaded, 10, "double"
);

assert.deepEqual(double.state.bases, [null, 10, 11]);
assert.equal(double.runsScored, 2);

pass("Double advances runners two bases");

const triple = applyPlateAppearanceOutcome(
  loaded, 10, "triple"
);

assert.deepEqual(triple.state.bases, [null, null, 10]);
assert.equal(triple.runsScored, 3);

pass("Triple clears occupied bases");

const homer = applyPlateAppearanceOutcome(
  loaded, 10, "home-run"
);

assert.equal(homer.runsScored, 4);
assert.equal(homer.runsBattedIn, 4);
assert.deepEqual(homer.state.bases, [null, null, null]);
assert.deepEqual(homer.scoringPlayerIds, [13, 12, 11, 10]);

pass("Grand slam scores four runs");

const solo = applyPlateAppearanceOutcome(
  empty, 10, "home-run"
);

assert.equal(solo.runsScored, 1);

pass("Solo home run scores batter");

const strikeout = applyPlateAppearanceOutcome(
  loaded, 10, "strikeout"
);

assert.equal(strikeout.state.outs, 2);
assert.deepEqual(strikeout.state.bases, loaded.bases);
assert.equal(strikeout.runsScored, 0);

pass("Strikeout records an out");

const thirdOut = applyPlateAppearanceOutcome(
  strikeout.state, 10, "ball-in-play-out"
);

assert.equal(thirdOut.state.outs, 3);
assert.equal(thirdOut.inningComplete, true);

pass("Third out completes half-inning");

assert.throws(() =>
  applyPlateAppearanceOutcome(
    thirdOut.state, 10, "single"
  )
);

pass("Completed inning rejects further appearances");

assert.throws(() =>
  applyPlateAppearanceOutcome(
    loaded, 11, "single"
  )
);

assert.throws(() =>
  applyPlateAppearanceOutcome(
    { outs: 0, bases: [11, 11, null] },
    10,
    "single"
  )
);

pass("Invalid baserunner configurations rejected");

assert.deepEqual(loaded, {
  outs: 1,
  bases: [11, 12, 13],
});

pass("Original base-out state remains unchanged");

console.log("ALL 15 BASE RUNNING CHECKS PASSED");
