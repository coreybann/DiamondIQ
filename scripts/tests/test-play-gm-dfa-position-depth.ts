import assert from "node:assert/strict";
import { evaluateDFAPositionDepth } from "../../src/lib/play-gm/evaluateDFAPositionDepth";
import type {
  GMUniverse,
  GMPlayer,
} from "../../src/lib/play-gm/universeTypes";

const positions = [
  ...Array(5).fill("SP"),
  ...Array(7).fill("RP"),
  "C", "C",
  "1B", "2B", "3B", "SS",
  "LF", "CF", "RF", "OF",
  "DH",
];

const players: GMPlayer[] = positions.map(
  (position, index) => ({
    id: 100 + index,
    name: `Test Player ${index}`,
    age: 29,
    position,
    bats: "R",
    throws: "R",
    organizationId: 147,
    rosterStatus: "40-man",
    onFortyMan: true,
    onActiveRoster: false,
    salaryMillions: 1,
    salaryType: "listed",
    contractStatus: "Under contract",
    prospectProjectionScore: null,
    prospectDevelopmentScore: null,
  })
);

const universe: GMUniverse = {
  schemaVersion: 1,
  initializedAt: "2026-11-29T00:00:00.000Z",
  currentDate: "2026-12-01",
  season: 2027,
  teams: [
    {
      id: 147,
      name: "New York Yankees",
      abbreviation: "NYY",
      playerIds: players.map(player => player.id),
      payrollMillions: 250,
      payrollKnown: true,
    },
    {
      id: 111,
      name: "Boston Red Sox",
      abbreviation: "BOS",
      playerIds: [],
      payrollMillions: 200,
      payrollKnown: true,
    },
  ],
  players,
  transactions: [],
};

const before = structuredClone(universe);

function evaluate(
  outgoingPosition: string,
  incomingPosition: string,
  source = universe
) {
  const outgoing = source.players.find(
    player =>
      player.position === outgoingPosition &&
      player.onFortyMan
  )!;

  return evaluateDFAPositionDepth(
    source,
    147,
    outgoing.id,
    incomingPosition
  );
}

assert.equal(
  evaluate("SP", "SP").canRemovePlayer,
  true
);
console.log("Same-position starting pitcher replacement allowed: PASS");

assert.equal(
  evaluate("SP", "1B").canRemovePlayer,
  false
);
console.log("Minimum rotation depth protected: PASS");

assert.equal(
  evaluate("RP", "OF").canRemovePlayer,
  false
);
console.log("Minimum bullpen depth protected: PASS");

assert.equal(
  evaluate("RP", "CP").canRemovePlayer,
  true
);
console.log("Closer recognized as relief pitcher: PASS");

assert.equal(
  evaluate("C", "DH").canRemovePlayer,
  false
);
console.log("Catching depth protected: PASS");

assert.equal(
  evaluate("C", "C").canRemovePlayer,
  true
);
console.log("Catcher replacement allowed: PASS");

assert.equal(
  evaluate("SS", "2B").canRemovePlayer,
  false
);
console.log("Individual infield positions protected: PASS");

assert.equal(
  evaluate("LF", "CF").canRemovePlayer,
  true
);
console.log("Combined outfield replacement allowed: PASS");

assert.equal(
  evaluate("RF", "DH").canRemovePlayer,
  false
);
console.log("Minimum combined outfield depth protected: PASS");

assert.equal(
  evaluate("DH", "SP").canRemovePlayer,
  true
);
console.log("Designated hitter removal allowed: PASS");

const surplus = structuredClone(universe);

surplus.players.push({
  ...players[0],
  id: 999,
  name: "Extra Starting Pitcher",
});

surplus.teams[0].playerIds.push(999);

assert.equal(
  evaluate("SP", "1B", surplus).canRemovePlayer,
  true
);
console.log("Surplus positional depth permits removal: PASS");

const shortage = structuredClone(universe);

shortage.players[0].onFortyMan = false;
shortage.players[0].rosterStatus = "minor-league";

assert.equal(
  evaluate("SP", "SP", shortage).canRemovePlayer,
  true
);
console.log("Existing shortage permits equivalent replacement: PASS");

assert.equal(
  evaluate("SP", "RP", shortage).canRemovePlayer,
  false
);
console.log("Existing positional shortage cannot worsen: PASS");

const genericPitcher = evaluate("SP", "P");

assert.equal(genericPitcher.canRemovePlayer, false);

assert.ok(
  genericPitcher.depthEvaluations.some(
    entry =>
      entry.position === "P" &&
      entry.currentDepth === entry.projectedDepth
  )
);
console.log("Generic pitcher preserves combined depth but not rotation depth: PASS");

assert.throws(
  () => evaluateDFAPositionDepth(
    universe, 999, 100, "SP"
  ),
  /Organization not found/
);
console.log("Invalid organization rejected: PASS");

assert.throws(
  () => evaluateDFAPositionDepth(
    universe, 111, 100, "SP"
  ),
  /not on the organization's 40-man roster/
);
console.log("Other organization player protected: PASS");

assert.throws(
  () => evaluateDFAPositionDepth(
    universe, 147, 100, ""
  ),
  /Invalid incoming player position/
);
console.log("Invalid incoming position rejected: PASS");

assert.deepEqual(universe, before);
console.log("Original universe preserved: PASS");

console.log("\nPOSITIONAL DEPTH COMPARISON");

console.table([
  {
    outgoing: "SP",
    incoming: "SP",
    allowed: evaluate("SP", "SP").canRemovePlayer,
  },
  {
    outgoing: "SP",
    incoming: "1B",
    allowed: evaluate("SP", "1B").canRemovePlayer,
  },
  {
    outgoing: "RP",
    incoming: "CP",
    allowed: evaluate("RP", "CP").canRemovePlayer,
  },
  {
    outgoing: "C",
    incoming: "DH",
    allowed: evaluate("C", "DH").canRemovePlayer,
  },
  {
    outgoing: "LF",
    incoming: "CF",
    allowed: evaluate("LF", "CF").canRemovePlayer,
  },
]);

console.log("\nDFA POSITIONAL DEPTH TESTS: PASS");
