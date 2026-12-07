import assert from "node:assert/strict";
import {
  buildHistoricalOutrightIndex,
  loadHistoricalOutrightIndex,
} from "../../src/lib/play-gm/buildHistoricalOutrightIndex";

async function main() {
  const records = [
    { transactionId: 1, playerId: 100, date: "2024-06-01" },
    { transactionId: 2, playerId: 100, date: "2025-07-01" },
    { transactionId: 3, playerId: 101, date: "2026-01-01" },
  ];

  const before = structuredClone(records);

  const index = buildHistoricalOutrightIndex([
    ...records,
    records[0],
  ]);

  assert.equal(index.totalTransactions, 3);
  assert.equal(index.uniquePlayers, 2);

  console.log("Duplicate transactions removed: PASS");

  assert.equal(index.byPlayer.get(100)?.length, 2);

  console.log("Multiple career outrights indexed: PASS");

  assert.equal(index.byPlayer.get(101)?.length, 1);

  console.log("Individual player history preserved: PASS");

  assert.equal(index.byPlayer.has(999), false);

  console.log("Missing player history remains unknown: PASS");

  const reversed = buildHistoricalOutrightIndex(
    [...records].reverse()
  );

  assert.deepEqual(
    reversed.byPlayer.get(100),
    index.byPlayer.get(100)
  );

  console.log("History chronologically ordered: PASS");

  assert.throws(
    () => buildHistoricalOutrightIndex([
      ...records,
      { ...records[0], playerId: 999 },
    ]),
    /Conflicting historical outright records/
  );

  console.log("Conflicting transactions rejected: PASS");

  assert.deepEqual(records, before);

  console.log("Original transaction data preserved: PASS");

  await assert.rejects(
    () => loadHistoricalOutrightIndex(
      2027,
      "2026-11-14"
    ),
    /Invalid outright history season range/
  );

  console.log("Invalid season range rejected: PASS");

  console.log("\nLoading historical MLB transactions...");

  const historical = await loadHistoricalOutrightIndex(
    2020,
    "2026-11-14"
  );

  assert.equal(historical.coverage.length, 7);
  assert.ok(historical.totalTransactions > 0);

  console.log("Multi-season historical coverage loaded: PASS");

  for (const history of historical.byPlayer.values()) {
    assert.ok(
      history.every(
        record => record.date <= historical.referenceDate
      )
    );
  }

  console.log("Franchise reference date respected: PASS");

  console.table(historical.coverage);

  console.log(
    "Total outright transactions:",
    historical.totalTransactions
  );

  console.log(
    "Unique players:",
    historical.uniquePlayers
  );

  console.log("\nOUTRIGHT HISTORY INDEX TESTS: PASS");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
