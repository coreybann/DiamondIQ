import assert from "node:assert/strict";
import {
  selectWaiverPrioritySeason,
  WAIVER_PRIORITY_TRANSITION_DAYS,
} from "../../src/lib/play-gm/selectWaiverPrioritySeason";

assert.equal(WAIVER_PRIORITY_TRANSITION_DAYS, 30);

console.log("30-day transition rule configured: PASS");

const cases = [
  ["2026-11-14", 2026, "Offseason"],
  ["2026-12-31", 2026, "Calendar year end"],
  ["2027-01-01", 2026, "New calendar year"],
  ["2027-02-15", 2026, "Spring training"],
  ["2027-03-24", 2026, "Day before Opening Day"],
  ["2027-03-25", 2026, "Opening Day"],
  ["2027-04-15", 2026, "Early regular season"],
  ["2027-04-23", 2026, "Final previous-season priority day"],
  ["2027-04-24", 2027, "Priority transition day"],
  ["2027-04-25", 2027, "Day after transition"],
  ["2027-04-30", 2027, "Late April"],
  ["2027-07-31", 2027, "Midseason"],
  ["2027-09-30", 2027, "Late regular season"],
  ["2027-10-15", 2027, "Postseason"],
] as const;

for (const [date, expected, label] of cases) {
  const result = selectWaiverPrioritySeason(
    date, 2027, "2027-03-25"
  );

  assert.equal(result.referenceSeason, expected);
  assert.equal(result.transitionDate, "2027-04-24");

  assert.equal(
    result.referencePeriod,
    expected === 2027
      ? "current-season"
      : "previous-season"
  );

  assert.equal(
    result.tiebreakerSeason,
    expected - 1
  );

  console.log(`${label}: PASS`);
}

const futureSeasons = [
  [2028, "2028-03-30", "2028-04-29"],
  [2029, "2029-03-29", "2029-04-28"],
  [2030, "2030-04-01", "2030-05-01"],
] as const;

for (const [season, opening, transition] of futureSeasons) {
  const result = selectWaiverPrioritySeason(
    transition, season, opening
  );

  assert.equal(result.transitionDate, transition);
  assert.equal(result.referenceSeason, season);
  assert.equal(result.tiebreakerSeason, season - 1);

  console.log(`Dynamic ${season} transition: PASS`);
}

assert.throws(
  () => selectWaiverPrioritySeason(
    "2027-02-30", 2027, "2027-03-25"
  ),
  /Invalid waiver priority date/
);

console.log("Invalid simulation date rejected: PASS");

assert.throws(
  () => selectWaiverPrioritySeason(
    "2027-04-01", 2027, "2027-02-30"
  ),
  /Invalid regular season opening date/
);

console.log("Invalid Opening Day rejected: PASS");

assert.throws(
  () => selectWaiverPrioritySeason(
    "2027-04-01", 2027, "2028-03-25"
  ),
  /Opening date does not match franchise season/
);

console.log("Incorrect Opening Day season rejected: PASS");

assert.throws(
  () => selectWaiverPrioritySeason(
    "2025-12-01", 2027, "2027-03-25"
  ),
  /date does not match franchise season/
);

console.log("Incorrect franchise calendar year rejected: PASS");

assert.throws(
  () => selectWaiverPrioritySeason(
    "2027-04-01", 2027.5, "2027-03-25"
  ),
  /Invalid waiver priority season/
);

console.log("Invalid franchise season rejected: PASS");

console.log("\nSEASONAL WAIVER PRIORITY COMPARISON");

console.table(
  cases.map(([date, , label]) => {
    const result = selectWaiverPrioritySeason(
      date, 2027, "2027-03-25"
    );

    return {
      scenario: label,
      date,
      referenceSeason: result.referenceSeason,
      referencePeriod: result.referencePeriod,
      tiebreakerSeason: result.tiebreakerSeason,
    };
  })
);

console.log("\nWAIVER PRIORITY SEASON TESTS: PASS");
