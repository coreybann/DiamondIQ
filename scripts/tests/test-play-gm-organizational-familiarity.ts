import assert from "node:assert/strict";
import { evaluateOrganizationalFamiliarity } from "../../src/lib/play-gm/evaluateOrganizationalFamiliarity";

const returning = evaluateOrganizationalFamiliarity({
  teamId: 147,
  formerTeamId: 147,
});

assert.equal(returning.familiarityScore, 90);
assert.equal(returning.relationship, "returning");
assert.equal(returning.returningToFormerTeam, true);

console.log("Returning to former organization rewarded: PASS");

const previous = evaluateOrganizationalFamiliarity({
  teamId: 111,
  formerTeamId: 147,
  previousTeamIds: [111, 119],
});

assert.equal(previous.familiarityScore, 75);
assert.equal(previous.relationship, "previous-organization");

console.log("Previous organizational experience rewarded: PASS");

const unfamiliar = evaluateOrganizationalFamiliarity({
  teamId: 121,
  formerTeamId: 147,
  previousTeamIds: [111, 119],
});

assert.equal(unfamiliar.familiarityScore, 50);
assert.equal(unfamiliar.relationship, "neutral");

console.log("New organization receives neutral score: PASS");

const unknown = evaluateOrganizationalFamiliarity({
  teamId: 147,
  formerTeamId: null,
});

assert.equal(unknown.familiarityScore, 50);

console.log("Unknown organizational history handled: PASS");

const overlap = evaluateOrganizationalFamiliarity({
  teamId: 147,
  formerTeamId: 147,
  previousTeamIds: [147, 111],
});

assert.equal(overlap.familiarityScore, 90);

console.log("Most recent organization takes priority: PASS");

assert.ok(
  returning.familiarityScore >
  previous.familiarityScore
);

assert.ok(
  previous.familiarityScore >
  unfamiliar.familiarityScore
);

console.log("Organizational preference hierarchy enforced: PASS");

assert.throws(() =>
  evaluateOrganizationalFamiliarity({
    teamId: -1,
    formerTeamId: 147,
  })
);

assert.throws(() =>
  evaluateOrganizationalFamiliarity({
    teamId: 147,
    formerTeamId: -1,
  })
);

assert.throws(() =>
  evaluateOrganizationalFamiliarity({
    teamId: 147,
    formerTeamId: null,
    previousTeamIds: [NaN],
  })
);

console.log("Invalid organizational inputs rejected: PASS");

console.log("\nORGANIZATIONAL FAMILIARITY TESTS: PASS");
