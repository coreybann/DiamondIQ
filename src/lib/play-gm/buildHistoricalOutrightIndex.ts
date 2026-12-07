import {
  loadHistoricalOutrightTransactions,
  type GMHistoricalOutrightTransaction,
} from "./loadHistoricalOutrightTransactions";

export function buildHistoricalOutrightIndex(
  transactions: readonly GMHistoricalOutrightTransaction[]
) {
  const unique = new Map<
    number,
    GMHistoricalOutrightTransaction
  >();

  for (const transaction of transactions) {
    const existing = unique.get(transaction.transactionId);

    if (
      existing &&
      (
        existing.playerId !== transaction.playerId ||
        existing.date !== transaction.date
      )
    ) {
      throw new Error("Conflicting historical outright records.");
    }

    unique.set(transaction.transactionId, {
      ...transaction,
    });
  }

  const byPlayer = new Map<
    number,
    GMHistoricalOutrightTransaction[]
  >();

  for (const transaction of unique.values()) {
    const history =
      byPlayer.get(transaction.playerId) ?? [];

    history.push(transaction);

    byPlayer.set(transaction.playerId, history);
  }

  for (const history of byPlayer.values()) {
    history.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.transactionId - b.transactionId
    );
  }

  return {
    byPlayer,
    totalTransactions: unique.size,
    uniquePlayers: byPlayer.size,
  };
}

export async function loadHistoricalOutrightIndex(
  firstSeason: number,
  referenceDate: string
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(referenceDate) ||
    !Number.isFinite(Date.parse(referenceDate)) ||
    new Date(referenceDate).toISOString().slice(0, 10)
      !== referenceDate
  ) {
    throw new Error("Invalid outright history reference date.");
  }

  const lastSeason = Number(referenceDate.slice(0, 4));

  if (
    !Number.isSafeInteger(firstSeason) ||
    firstSeason < 1900 ||
    firstSeason > lastSeason ||
    lastSeason > 2100
  ) {
    throw new Error("Invalid outright history season range.");
  }

  const transactions: GMHistoricalOutrightTransaction[] = [];

  const coverage: {
    season: number;
    transactions: number;
  }[] = [];

  for (
    let season = firstSeason;
    season <= lastSeason;
    season++
  ) {
    const records =
      await loadHistoricalOutrightTransactions(
        season,
        referenceDate
      );

    transactions.push(...records);

    coverage.push({
      season,
      transactions: records.length,
    });
  }

  return {
    ...buildHistoricalOutrightIndex(transactions),
    referenceDate,
    firstSeason,
    lastSeason,
    coverage,
  };
}
