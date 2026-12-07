import assert from "node:assert/strict";

import {
  getAnnualAgingChange,
  calculateExpectedAgingChange,
  getPlayerAgingCurve,
} from "../../src/lib/play-gm/playerAgingCurves";

function pass(message: string) {
  console.log(message + ": PASS");
}

assert.ok(getAnnualAgingChange(19, "hitter") > 0);
assert.ok(getAnnualAgingChange(19, "pitcher") > 0);

pass("Young players receive positive aging progression");

assert.ok(
  getAnnualAgingChange(19, "hitter") >
  getAnnualAgingChange(25, "hitter")
);

pass("Development slows as hitters mature");

assert.ok(
  getAnnualAgingChange(19, "pitcher") >
  getAnnualAgingChange(25, "pitcher")
);

pass("Development slows as pitchers mature");

assert.equal(getAnnualAgingChange(29, "hitter"), 0);
assert.equal(getAnnualAgingChange(29, "pitcher"), 0);

pass("Prime-age players have neutral aging expectations");

assert.ok(getAnnualAgingChange(33, "hitter") < 0);
assert.ok(getAnnualAgingChange(33, "pitcher") < 0);

pass("Veterans receive age-related decline");

assert.ok(
  getAnnualAgingChange(40, "hitter") <
  getAnnualAgingChange(33, "hitter")
);

assert.ok(
  getAnnualAgingChange(40, "pitcher") <
  getAnnualAgingChange(33, "pitcher")
);

pass("Decline accelerates at advanced ages");

assert.notEqual(
  getAnnualAgingChange(35, "hitter"),
  getAnnualAgingChange(35, "pitcher")
);

pass("Hitter and pitcher aging curves differ");

assert.equal(
  getAnnualAgingChange(24, "hitter"),
  1.5
);

assert.equal(
  getAnnualAgingChange(24, "pitcher"),
  1.625
);

pass("Intermediate ages interpolate smoothly");

assert.equal(
  getAnnualAgingChange(50, "hitter"),
  -6
);

assert.equal(
  getAnnualAgingChange(15, "pitcher"),
  4
);

pass("Aging curve boundaries remain controlled");

assert.equal(
  getAnnualAgingChange(null, "hitter"),
  0
);

pass("Unknown ages receive no artificial aging change");

assert.equal(
  calculateExpectedAgingChange(25, "hitter", 0),
  0
);

pass("Zero elapsed days produce no change");

const monthly =
  calculateExpectedAgingChange(23, "hitter", 30);

const annual =
  calculateExpectedAgingChange(23, "hitter", 365);

assert.ok(monthly > 0);
assert.ok(monthly < annual);
assert.ok(Math.abs(annual - 2) < 0.01);

pass("Development changes scale with elapsed time");

assert.ok(
  calculateExpectedAgingChange(
    35, "pitcher", 30
  ) < 0
);

pass("Time-based veteran decline supported");

assert.throws(() =>
  getAnnualAgingChange(-1, "hitter")
);

assert.throws(() =>
  getAnnualAgingChange(NaN, "pitcher")
);

assert.throws(() =>
  calculateExpectedAgingChange(
    25, "hitter", -30
  )
);

assert.throws(() =>
  calculateExpectedAgingChange(
    25, "hitter", 1.5
  )
);

pass("Invalid aging inputs rejected");

const curve = getPlayerAgingCurve("hitter");

curve[0].annualTalentChange = 999;

assert.equal(
  getAnnualAgingChange(16, "hitter"),
  4.5
);

pass("Aging curve definitions protected from mutation");

console.log("AGE | HITTER | PITCHER");

for (const age of [19, 23, 27, 29, 33, 37, 40]) {
  console.log(
    age + " | " +
    getAnnualAgingChange(age, "hitter").toFixed(2) +
    " | " +
    getAnnualAgingChange(age, "pitcher").toFixed(2)
  );
}

console.log("ALL 15 AGING CURVE CHECKS PASSED");
