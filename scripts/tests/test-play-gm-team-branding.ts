import assert from "node:assert/strict";

import {
  getGameTeamBranding,
  getAllGameTeamBranding,
  gameHexToRGB,
  getGameTeamCSSVariables,
} from "../../src/lib/play-gm/gameTeamBranding";

let passed = 0;

function pass(name: string) {
  passed++;
  console.log(name + ": PASS");
}

const teams = getAllGameTeamBranding();

assert.equal(teams.length, 30);
pass("All 30 MLB franchises supported");

assert.equal(
  new Set(teams.map(team => team.teamId)).size,
  30
);
pass("Unique franchise IDs");

assert.equal(
  new Set(teams.map(team => team.abbreviation)).size,
  30
);
pass("Unique team abbreviations");

assert.equal(
  new Set(teams.map(team => team.name)).size,
  30
);
pass("Unique franchise names");

const expectedIds = [
  108, 109, 110, 111, 112, 113, 114, 115,
  116, 117, 118, 119, 120, 121, 133, 134,
  135, 136, 137, 138, 139, 140, 141, 142,
  143, 144, 145, 146, 147, 158,
];

assert.deepEqual(
  teams.map(team => team.teamId).sort((a, b) => a - b),
  expectedIds
);
pass("MLB franchise identifiers recognized");

assert.ok(
  teams.every(team => team.city.length > 0)
);
pass("Team locations available");

assert.ok(
  teams.every(team => team.stadium.length > 0)
);
pass("Stadium names available");

assert.ok(
  teams.every(team =>
    [team.primary, team.secondary, team.accent]
      .every(color => /^#[0-9a-fA-F]{6}$/.test(color))
  )
);
pass("All franchise colors valid");

assert.ok(
  teams.every(team =>
    team.logoUrl.endsWith(
      "/" + team.teamId + ".svg"
    )
  )
);
pass("Team-specific logo URL generation");

const yankees = getGameTeamBranding(147)!;

assert.equal(yankees.abbreviation, "NYY");
assert.equal(yankees.stadium, "Yankee Stadium");
pass("Yankees branding");

const braves = getGameTeamBranding(144)!;

assert.equal(braves.abbreviation, "ATL");
assert.equal(braves.stadium, "Truist Park");
pass("Braves branding");

assert.equal(getGameTeamBranding(999), null);
pass("Unknown franchise handled");

assert.equal(
  gameHexToRGB("#FFFFFF"),
  "255, 255, 255"
);
pass("White color conversion");

assert.equal(
  gameHexToRGB("#000000"),
  "0, 0, 0"
);
pass("Black color conversion");

assert.equal(
  gameHexToRGB("#D5B36B"),
  "213, 179, 107"
);
pass("Accent color conversion");

assert.throws(() => gameHexToRGB("invalid"));
pass("Invalid color rejected");

const variables = getGameTeamCSSVariables(147);

assert.equal(
  variables["--gm-primary"],
  yankees.primary
);
pass("Dynamic primary CSS variable");

assert.equal(
  variables["--gm-secondary"],
  yankees.secondary
);
pass("Dynamic secondary CSS variable");

assert.equal(
  variables["--gm-accent"],
  yankees.accent
);
pass("Dynamic accent CSS variable");

assert.equal(
  variables["--gm-accent-rgb"],
  gameHexToRGB(yankees.accent)
);
pass("Dynamic RGB CSS variable");

assert.equal(
  getGameTeamCSSVariables(999)["--gm-accent"],
  "#D5B36B"
);
pass("Default branding fallback");

yankees.primary = "#FFFFFF";

assert.notEqual(
  getGameTeamBranding(147)!.primary,
  "#FFFFFF"
);
pass("Stored branding protected from mutation");

assert.deepEqual(
  getAllGameTeamBranding(),
  getAllGameTeamBranding()
);
pass("Deterministic branding retrieval");

assert.ok(
  teams.every(team =>
    Object.keys(
      getGameTeamCSSVariables(team.teamId)
    ).length === 6
  )
);
pass("Complete CSS branding for every franchise");

console.log();
console.log("TESTS PASSED: " + passed + "/24");
console.log("PLAY GM TEAM BRANDING: PASS");
