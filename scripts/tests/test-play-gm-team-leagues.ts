import assert from "node:assert/strict";
import { getMLBTeamLeague } from "../../src/lib/play-gm/getMLBTeamLeague";

const americanLeague = [
  [108, "Angels"],
  [110, "Orioles"],
  [111, "Red Sox"],
  [114, "Guardians"],
  [116, "Tigers"],
  [117, "Astros"],
  [118, "Royals"],
  [133, "Athletics"],
  [136, "Mariners"],
  [139, "Rays"],
  [140, "Rangers"],
  [141, "Blue Jays"],
  [142, "Twins"],
  [145, "White Sox"],
  [147, "Yankees"],
] as const;

const nationalLeague = [
  [109, "Diamondbacks"],
  [112, "Cubs"],
  [113, "Reds"],
  [115, "Rockies"],
  [119, "Dodgers"],
  [120, "Nationals"],
  [121, "Mets"],
  [134, "Pirates"],
  [135, "Padres"],
  [137, "Giants"],
  [138, "Cardinals"],
  [143, "Phillies"],
  [144, "Braves"],
  [146, "Marlins"],
  [158, "Brewers"],
] as const;

for (const [id, name] of americanLeague) {
  assert.equal(getMLBTeamLeague(id), "AL");
  console.log(`${name} — American League: PASS`);
}

for (const [id, name] of nationalLeague) {
  assert.equal(getMLBTeamLeague(id), "NL");
  console.log(`${name} — National League: PASS`);
}

assert.equal(americanLeague.length, 15);
assert.equal(nationalLeague.length, 15);

console.log("Both leagues contain 15 organizations: PASS");

const allIds = [
  ...americanLeague.map(([id]) => id),
  ...nationalLeague.map(([id]) => id),
];

assert.equal(new Set(allIds).size, 30);

console.log("All 30 organization IDs unique: PASS");

for (const invalidId of [
  0, -1, 999, 147.5, NaN, Infinity
]) {
  assert.throws(
    () => getMLBTeamLeague(invalidId),
    /Unknown MLB organization/
  );
}

console.log("Invalid organization IDs rejected: PASS");

console.log("\nMLB LEAGUE IDENTIFICATION TESTS: PASS");
