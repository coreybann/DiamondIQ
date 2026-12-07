import assert from "node:assert/strict";
import {
  loadHistoricalOutrightTransactions,
} from "../../src/lib/play-gm/loadHistoricalOutrightTransactions";

async function main() {
  const referenceDate = "2026-11-14";

  const records =
    await loadHistoricalOutrightTransactions(
      2026,
      referenceDate
    );

  assert.ok(records.length > 0);

  console.log("Historical outright transactions loaded: PASS");

  assert.ok(
    records.every(record =>
      Number.isSafeInteger(record.playerId) &&
      record.playerId > 0
    )
  );

  console.log("Player identifiers validated: PASS");

  assert.equal(
    new Set(
      records.map(record => record.transactionId)
    ).size,
    records.length
  );

  console.log("Duplicate transactions prevented: PASS");

  assert.ok(
    records.every(record =>
      record.date >= "2026-01-01" &&
      record.date <= referenceDate
    )
  );

  console.log("Franchise reference date respected: PASS");

  assert.deepEqual(
    records,
    [...records].sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.transactionId - b.transactionId
    )
  );

  console.log("Transactions chronologically ordered: PASS");

  await assert.rejects(
    () => loadHistoricalOutrightTransactions(
      2027,
      referenceDate
    ),
    /Cannot load future transaction seasons/
  );

  console.log("Future transaction seasons rejected: PASS");

  await assert.rejects(
    () => loadHistoricalOutrightTransactions(
      2026,
      "2026-02-30"
    ),
    /Invalid transaction reference date/
  );

  console.log("Invalid reference date rejected: PASS");

  await assert.rejects(
    () => loadHistoricalOutrightTransactions(
      2026.5,
      referenceDate
    ),
    /Invalid historical transaction season/
  );

  console.log("Invalid transaction season rejected: PASS");

  console.log("\nHISTORICAL OUTRIGHT SUMMARY");

  console.table([{
    season: 2026,
    referenceDate,
    outrightTransactions: records.length,
    uniquePlayers: new Set(
      records.map(record => record.playerId)
    ).size,
  }]);

  console.log("\nHISTORICAL OUTRIGHT TRANSACTION TESTS: PASS");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
