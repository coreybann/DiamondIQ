import assert from "node:assert/strict";

import {
  GM_MINOR_LEAGUE_LEVELS,
} from "../../src/lib/play-gm/minorLeagueSimulationTypes";

import {
  getMinorLeagueSeasonCalendar,
  getMinorLeagueCalendarStatus,
  isMinorLeaguePlayingDay,
  getMinorLeaguePlayingDays,
} from "../../src/lib/play-gm/minorLeagueCalendar";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const season = 2027;

const expected = {
  AAA: 150,
  AA: 138,
  "High-A": 132,
  "Single-A": 132,
};

for (const level of GM_MINOR_LEAGUE_LEVELS) {
  const calendar =
    getMinorLeagueSeasonCalendar(season, level);

  const dates =
    getMinorLeaguePlayingDays(season, level);

  assert.equal(
    calendar.scheduledPlayingDays,
    expected[level]
  );

  assert.equal(dates.length, expected[level]);

  pass(level + " scheduled playing days");

  assert.equal(dates[0], calendar.openingDate);
  assert.equal(dates.at(-1), calendar.closingDate);

  pass(level + " calendar boundaries");

  assert.equal(new Set(dates).size, dates.length);

  assert.ok(
    dates.every(date =>
      isMinorLeaguePlayingDay(date, season, level)
    )
  );

  pass(level + " unique valid playing dates");
}

const aaa =
  getMinorLeagueSeasonCalendar(season, "AAA");

const aa =
  getMinorLeagueSeasonCalendar(season, "AA");

assert.ok(aaa.openingDate < aa.openingDate);
pass("Triple-A opens before Double-A");

assert.ok(aaa.closingDate > aa.closingDate);
pass("Triple-A season extends beyond Double-A");

assert.equal(
  getMinorLeagueCalendarStatus(
    "2027-06-07", season, "AAA"
  ),
  "rest-day"
);
pass("Monday rest day");

assert.equal(
  getMinorLeagueCalendarStatus(
    "2027-06-08", season, "AAA"
  ),
  "playing-day"
);
pass("Tuesday playing day");

assert.equal(
  getMinorLeagueCalendarStatus(
    "2026-12-06", season, "AAA"
  ),
  "preseason"
);
pass("Previous-year offseason blocks simulation");

assert.equal(
  getMinorLeagueCalendarStatus(
    "2027-02-01", season, "AA"
  ),
  "preseason"
);
pass("Preseason blocks simulation");

assert.equal(
  getMinorLeagueCalendarStatus(
    "2027-11-01", season, "Single-A"
  ),
  "offseason"
);
pass("Completed season blocks simulation");

for (const year of [2028, 2029, 2030, 2031]) {
  for (const level of GM_MINOR_LEAGUE_LEVELS) {
    assert.equal(
      getMinorLeaguePlayingDays(year, level).length,
      expected[level]
    );
  }
}
pass("Multi-season calendar consistency");

assert.deepEqual(
  getMinorLeaguePlayingDays(season, "AAA"),
  getMinorLeaguePlayingDays(season, "AAA")
);
pass("Deterministic calendar generation");

assert.throws(() =>
  getMinorLeagueSeasonCalendar(2027.5, "AAA")
);
pass("Invalid season rejected");

for (const date of [
  "invalid",
  "2027-02-30",
  "2027-13-01",
  "",
]) {
  assert.throws(() =>
    isMinorLeaguePlayingDay(date, season, "AAA")
  );
}
pass("Invalid dates rejected");

assert.equal(aaa.source, "simulated");
pass("Calendar source identified");

console.log();
console.log("TESTS PASSED: " + passed + "/24");
console.log("MINOR LEAGUE CALENDAR: PASS");
