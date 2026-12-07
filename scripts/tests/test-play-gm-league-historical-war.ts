import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseLeagueHistoricalWar,
} from "../../src/lib/play-gm/loadLeagueHistoricalWar";

function pass(label: string) {
  console.log(`${label}: PASS`);
}

const header =
  "mlb_player_id,player_name,season,total_fwar";

const csv = [
  header,
  "100,Player One,2024,10",
  "100,Player One,2025,2.5",
  "100,Player One,2026,1.5",
  "200,Player Two,2025,-0.5",
  "200,Player Two,2026,-1",
  "300,Player Three,2026,0",
  "400,Player Four,2024,5",
  "500,Player Five,2026,",
  ",Unmatched Player,2026,3",
  '600,"Player, Six",2026,2',
  "700,Player Seven,2026,invalid",
  "800,Player Eight,2025,1.2",
].join("\n");

const historical = parseLeagueHistoricalWar(csv);

assert.equal(historical.get(100), 4);
pass("2025 and 2026 WAR combined");

assert.equal(historical.has(400), false);
pass("2024 performance excluded");

assert.equal(historical.get(200), -1.5);
pass("Negative WAR preserved");

assert.equal(historical.get(300), 0);
pass("Actual zero WAR preserved");

assert.equal(historical.has(500), false);
pass("Missing WAR distinguished from zero");

assert.equal(historical.has(0), false);
pass("Unmatched MLB player IDs excluded");

assert.equal(historical.get(600), 2);
pass("Quoted CSV player names supported");

assert.equal(historical.has(700), false);
pass("Invalid WAR values excluded");

assert.equal(historical.get(800), 1.2);
pass("Single-season historical performance supported");

assert.throws(
  () => parseLeagueHistoricalWar(
    `${csv}\n100,Player One,2026,1.5`
  ),
  /Duplicate historical WAR player-season/
);
pass("Duplicate player-season records rejected");

assert.throws(
  () => parseLeagueHistoricalWar(csv, 2028),
  /only available for 2027/
);
pass("Unsupported historical seasons rejected");

assert.throws(
  () => parseLeagueHistoricalWar("name,war\nPlayer,2"),
  /Invalid league historical WAR columns/
);
pass("Invalid dataset columns rejected");

const liveCsv = readFileSync(
  "public/data/player-fwar-2024-2026-with-mlbamid.csv",
  "utf8"
);

const live = parseLeagueHistoricalWar(liveCsv);

assert.ok(live.size > 1000);
pass("Existing league-wide dataset successfully parsed");

assert.ok(
  [...live.values()].every(Number.isFinite)
);
pass("All historical WAR totals are finite");

assert.ok(
  [...live.values()].some(war => war < 0)
);
pass("Real negative WAR totals preserved");

assert.ok(live.has(592450));
assert.ok(live.has(605141));
pass("Established MLB players successfully mapped");

console.log("\nLEAGUE HISTORICAL WAR COVERAGE");
console.log("Unique players:", live.size);
console.log("Aaron Judge:", live.get(592450));
console.log("Mookie Betts:", live.get(605141));
console.log(
  "Negative WAR players:",
  [...live.values()].filter(war => war < 0).length
);

console.log("\nLEAGUE HISTORICAL WAR TESTS: PASS");
