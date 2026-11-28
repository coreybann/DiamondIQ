export type MLBTransaction = {
  id: number;
  date: string;
  typeCode: string;
  typeDesc: string;
  playerId: number;
  playerName: string;
  fromTeamId: number | null;
  toTeamId: number | null;
  description: string;
};

type MLBTransactionEntry = {
  id?: number;
  date?: string;
  typeCode?: string;
  typeDesc?: string;
  person?: {
    id?: number;
    fullName?: string;
  };
  fromTeam?: { id?: number };
  toTeam?: { id?: number };
  description?: string;
};

type MLBTransactionResponse = {
  transactions?: MLBTransactionEntry[];
};

export async function loadMLBTransactions(
  teamId: number,
  startDate: string,
  endDate: string
): Promise<MLBTransaction[]> {
  if (!Number.isInteger(teamId) || teamId <= 0) {
    throw new Error("Invalid MLB transaction team ID.");
  }

  for (const date of [startDate, endDate]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("Invalid MLB transaction date format.");
    }

    const parsed = new Date(`${date}T00:00:00.000Z`);

    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date
    ) {
      throw new Error("Invalid MLB transaction date.");
    }
  }

  if (startDate > endDate) {
    throw new Error("MLB transaction start date exceeds end date.");
  }

  const params = new URLSearchParams({
    teamId: String(teamId),
    startDate,
    endDate,
  });

  const response = await fetch(
    `https://statsapi.mlb.com/api/v1/transactions?${params}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error(
      `Unable to load MLB transactions for team ${teamId}.`
    );
  }

  const data =
    (await response.json()) as MLBTransactionResponse;

  if (!Array.isArray(data.transactions)) {
    throw new Error(
      `Invalid MLB transaction response for team ${teamId}.`
    );
  }

  return data.transactions.map((entry) => {
    if (
      !Number.isInteger(entry.id) ||
      !entry.id ||
      !entry.date ||
      !entry.typeCode ||
      !Number.isInteger(entry.person?.id) ||
      !entry.person?.id ||
      !entry.person.fullName
    ) {
      throw new Error(
        `Invalid MLB transaction for team ${teamId}.`
      );
    }

    return {
      id: entry.id,
      date: entry.date,
      typeCode: entry.typeCode,
      typeDesc: entry.typeDesc ?? "Unknown",
      playerId: entry.person.id,
      playerName: entry.person.fullName,
      fromTeamId: entry.fromTeam?.id ?? null,
      toTeamId: entry.toTeam?.id ?? null,
      description: entry.description ?? "",
    };
  });
}
