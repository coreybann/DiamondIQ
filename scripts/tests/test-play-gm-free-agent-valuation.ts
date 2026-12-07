import assert from "node:assert/strict";
import { test } from "node:test";

import { evaluateFreeAgentValue } from "../../src/lib/play-gm/evaluateFreeAgentValue";
import type { PlayerWarProjection } from "../../src/lib/play-gm/loadPlayerWarProjections";

const player = {
  playerId: 123456,
  age: 29,
  position: "SP",
  war2025_2026: 6,
};

test("uses the 2027 WAR projection", () => {
  const projections = new Map<number, PlayerWarProjection>([
    [
      player.playerId,
      {
        playerId: player.playerId,
        projectedWar: 4,
        season: 2027,
      },
    ],
  ]);

  const result = evaluateFreeAgentValue(player, projections);

  assert.equal(result.projectedWar, 4);
  assert.equal(result.projectedWarSource, "projection");
  assert.equal(result.estimatedAnnualValueMillions, 32);
  assert.ok(result.marketContract.aavMillions > 0);
});

test("uses historical WAR when projection is missing", () => {
  const result = evaluateFreeAgentValue(player, new Map());

  assert.equal(result.projectedWar, 3);
  assert.equal(result.projectedWarSource, "historical-fallback");
  assert.equal(result.estimatedAnnualValueMillions, 24);
});

test("rejects invalid player IDs", () => {
  assert.throws(() =>
    evaluateFreeAgentValue(
      { ...player, playerId: -1 },
      new Map()
    )
  );
});

test("calculates annual surplus consistently", () => {
  const result = evaluateFreeAgentValue(player, new Map());

  assert.equal(
    result.annualSurplusMillions,
    Math.round(
      (result.estimatedAnnualValueMillions -
        result.marketContract.aavMillions) * 10
    ) / 10
  );
});
