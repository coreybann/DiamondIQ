export type GMHistoricalOutrightTransaction = {
  transactionId: number;
  playerId: number;
  date: string;
};

export async function loadHistoricalOutrightTransactions(
  season: number,
  referenceDate: string
): Promise<GMHistoricalOutrightTransaction[]> {
  if (
    !Number.isSafeInteger(season) ||
    season < 1900 ||
    season > 2100
  ) {
    throw new Error("Invalid historical transaction season.");
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(referenceDate) ||
    !Number.isFinite(Date.parse(referenceDate)) ||
    new Date(referenceDate).toISOString().slice(0, 10)
      !== referenceDate
  ) {
    throw new Error("Invalid transaction reference date.");
  }

  const startDate = `${season}-01-01`;
  const seasonEnd = `${season}-12-31`;

  if (startDate > referenceDate) {
    throw new Error("Cannot load future transaction seasons.");
  }

  const endDate =
    referenceDate < seasonEnd
      ? referenceDate
      : seasonEnd;

  const params = new URLSearchParams({
    startDate,
    endDate,
    sportId: "1",
  });

  const response = await fetch(
    `https://statsapi.mlb.com/api/v1/transactions?${params}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error(
      `Historical transaction request failed: ${response.status}`
    );
  }

  const data = await response.json();

  if (!Array.isArray(data.transactions)) {
    throw new Error("Invalid historical transaction response.");
  }

  const records = new Map<
    number,
    GMHistoricalOutrightTransaction
  >();

  for (const transaction of data.transactions) {
    if (transaction.typeCode !== "OUT") {
      continue;
    }

    const transactionId = transaction.id;
    const playerId = transaction.person?.id;
    const date = transaction.date;

    if (playerId === undefined || playerId === null) {
      console.warn(
        `[Outright history] ${season}: skipped transaction ` +
        `${transactionId ?? "unknown"} — missing player ID.`
      );

      continue;
    }

    if (
      !Number.isSafeInteger(transactionId) ||
      transactionId <= 0 ||
      !Number.isSafeInteger(playerId) ||
      playerId <= 0 ||
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    ) {
      throw new Error(
        `Invalid outright transaction record in ${season}: ` +
        JSON.stringify({
          transactionId,
          playerId,
          date,
          typeCode: transaction.typeCode,
          typeDesc: transaction.typeDesc,
          description: transaction.description,
        })
      );
    }

    if (date < startDate || date > endDate) {
      continue;
    }

    const existing = records.get(transactionId);

    if (
      existing &&
      (
        existing.playerId !== playerId ||
        existing.date !== date
      )
    ) {
      throw new Error("Conflicting outright transaction records.");
    }

    records.set(transactionId, {
      transactionId,
      playerId,
      date,
    });
  }

  return [...records.values()].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.transactionId - b.transactionId
  );
}
