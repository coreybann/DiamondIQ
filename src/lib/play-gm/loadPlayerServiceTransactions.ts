import type {
  GMServiceTimeTransaction,
} from "./classifyServiceTimeTransaction";

export async function loadPlayerServiceTransactions(
  playerId: number,
  referenceDate: string,
  firstSeason = 2000
): Promise<GMServiceTimeTransaction[]> {
  if (!Number.isSafeInteger(playerId) || playerId <= 0) {
    throw new Error("Invalid service-time player ID.");
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(referenceDate) ||
    !Number.isFinite(Date.parse(referenceDate)) ||
    new Date(referenceDate).toISOString().slice(0, 10)
      !== referenceDate
  ) {
    throw new Error("Invalid service-time reference date.");
  }

  if (
    !Number.isSafeInteger(firstSeason) ||
    firstSeason < 1900 ||
    firstSeason > Number(referenceDate.slice(0, 4))
  ) {
    throw new Error("Invalid service-time history start.");
  }

  const params = new URLSearchParams({
    playerId: String(playerId),
    startDate: `${firstSeason}-01-01`,
    endDate: referenceDate,
  });

  const response = await fetch(
    `https://statsapi.mlb.com/api/v1/transactions?${params}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error(
      `Player transaction request failed: ${response.status}`
    );
  }

  const data = await response.json();

  if (!Array.isArray(data.transactions)) {
    throw new Error("Invalid player transaction response.");
  }

  const records: GMServiceTimeTransaction[] = [];

  for (const transaction of data.transactions) {
    if (transaction.person?.id !== playerId) {
      throw new Error("Unexpected player in transaction history.");
    }

    if (
      !Number.isSafeInteger(transaction.id) ||
      transaction.id <= 0 ||
      typeof transaction.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(transaction.date) ||
      !Number.isFinite(Date.parse(transaction.date)) ||
      new Date(transaction.date).toISOString().slice(0, 10)
        !== transaction.date ||
      typeof transaction.typeCode !== "string"
    ) {
      throw new Error("Invalid player transaction record.");
    }

    if (
      transaction.date < `${firstSeason}-01-01` ||
      transaction.date > referenceDate
    ) {
      continue;
    }

    records.push({
      id: transaction.id,
      date: transaction.date,
      effectiveDate: transaction.effectiveDate ?? undefined,
      typeCode: transaction.typeCode,
      description: transaction.description ?? undefined,
      fromTeam: transaction.fromTeam
        ? { id: transaction.fromTeam.id }
        : undefined,
      toTeam: transaction.toTeam
        ? { id: transaction.toTeam.id }
        : undefined,
    });
  }

  return records.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.id - b.id
  );
}
