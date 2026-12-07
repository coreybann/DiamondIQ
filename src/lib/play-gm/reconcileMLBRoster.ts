import {
  cancelDeferredElectionOnRosterReturn,
} from "./cancelDeferredElectionOnRosterReturn";
import type { GMPlayer } from "./universeTypes";
import type { MLBTransaction } from "./loadMLBTransactions";

type MLBPerson = {
  id?: number;
  fullName?: string;
  currentAge?: number;
  primaryPosition?: { abbreviation?: string };
  batSide?: { code?: string };
  pitchHand?: { code?: string };
};

export async function reconcileMLBRoster(
  teamId: number,
  players: GMPlayer[],
  transactions: MLBTransaction[],
  rosterSnapshotDate?: string
): Promise<GMPlayer[]> {
  if (
    rosterSnapshotDate !== undefined &&
    (
      !/^\d{4}-\d{2}-\d{2}$/.test(rosterSnapshotDate) ||
      !Number.isFinite(Date.parse(`${rosterSnapshotDate}T00:00:00.000Z`)) ||
      new Date(`${rosterSnapshotDate}T00:00:00.000Z`)
        .toISOString().slice(0, 10) !== rosterSnapshotDate
    )
  ) {
    throw new Error("Invalid roster snapshot date.");
  }
  const reconciled = players.map((player) => ({ ...player }));
  const byId = new Map(reconciled.map((player) => [player.id, player]));

  const relevant = transactions
    .filter(
      (transaction) =>
        (
          transaction.toTeamId === teamId ||
          transaction.fromTeamId === teamId
        ) &&
        (
          rosterSnapshotDate === undefined ||
          transaction.date > rosterSnapshotDate
        )
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  // Reject ambiguous same-day roster-changing transactions.
  const rosterChangingCodes = new Set(["DES", "SE", "SFA"]);
  const transactionsByPlayerAndDate = new Map<string, Set<string>>();

  for (const transaction of relevant) {
    if (!rosterChangingCodes.has(transaction.typeCode)) {
      continue;
    }

    const key = `${transaction.date}:${transaction.playerId}`;
    const codes = transactionsByPlayerAndDate.get(key) ?? new Set<string>();

    codes.add(transaction.typeCode);
    transactionsByPlayerAndDate.set(key, codes);

    if (codes.size > 1) {
      throw new Error(
        `Conflicting same-day roster transactions for player ${transaction.playerId} on ${transaction.date}.`
      );
    }
  }

  // Apply supported transactions in chronological order.
  for (const transaction of relevant) {
    if (
      transaction.typeCode === "REL" ||
      transaction.typeCode === "DFA"
    ) {
      const player = byId.get(transaction.playerId);

      if (player && player.organizationId === teamId) {
        player.organizationId = null;
        player.rosterStatus = "free-agent";
        player.onFortyMan = false;
        player.onActiveRoster = false;
        player.contractStatus = "Availability unresolved";
      }

      continue;
    }

    if (transaction.typeCode === "OUT") {
      const player = byId.get(transaction.playerId);

      if (player && transaction.fromTeamId === teamId) {
        player.rosterStatus = "minor-league";
        player.onFortyMan = false;
        player.onActiveRoster = false;
      }

      continue;
    }

    if (transaction.typeCode === "DES") {
      const player = byId.get(transaction.playerId);

      if (
        player &&
        player.organizationId === teamId &&
        transaction.toTeamId === teamId
      ) {
        player.rosterStatus = "designated-for-assignment";
        player.onFortyMan = false;
        player.onActiveRoster = false;
      }

      continue;
    }

    if (
      transaction.typeCode === "SFA" &&
      /minor[ -]league contract/i.test(transaction.description)
    ) {
      const player = byId.get(transaction.playerId);

      if (transaction.toTeamId !== teamId) {
        continue;
      }

      if (player) {
        if (
          player.organizationId !== null &&
          player.organizationId !== teamId
        ) {
          throw new Error(
            `Player ${player.id} belongs to another organization.`
          );
        }

        player.organizationId = teamId;
        player.rosterStatus = "minor-league";
        player.onFortyMan = false;
        player.onActiveRoster = false;
        player.contractStatus = "Minor-league contract";
      } else {
        const response = await fetch(
          `https://statsapi.mlb.com/api/v1/people/${transaction.playerId}`,
          { cache: "no-store" }
        );

        if (!response.ok) {
          throw new Error(
            `Unable to retrieve player ${transaction.playerId}.`
          );
        }

        const data = (await response.json()) as {
          people?: MLBPerson[];
        };

        const person = data.people?.[0];

        if (
          !person ||
          person.id !== transaction.playerId ||
          !person.fullName
        ) {
          throw new Error(
            `Invalid player details for ${transaction.playerId}.`
          );
        }

        const added: GMPlayer = {
          id: person.id,
          name: person.fullName,
          age: person.currentAge ?? null,
          position: person.primaryPosition?.abbreviation ?? "N/A",
          bats: person.batSide?.code ?? "—",
          throws: person.pitchHand?.code ?? "—",
          organizationId: teamId,
          rosterStatus: "minor-league",
          onFortyMan: false,
          onActiveRoster: false,
          salaryMillions: null,
          salaryType: "unknown",
          contractStatus: "Minor-league contract",
          prospectProjectionScore: null,
          prospectDevelopmentScore: null,
        };

        reconciled.push(added);
        byId.set(added.id, added);
      }

      continue;
    }

    const isSelection = transaction.typeCode === "SE";
    const isMajorLeagueSigning =
      transaction.typeCode === "SFA" &&
      !/minor[ -]league contract/i.test(transaction.description);

    if (!isSelection && !isMajorLeagueSigning) {
      continue;
    }

    // Only incoming transactions can add players to this organization.
    if (transaction.toTeamId !== teamId) {
      continue;
    }

    const existing = byId.get(transaction.playerId);

    if (existing) {
      if (
        existing.organizationId !== null &&
        existing.organizationId !== teamId
      ) {
        throw new Error(
          `Player ${existing.id} belongs to another organization.`
        );
      }

      existing.organizationId = teamId;
      existing.rosterStatus = "40-man";
      existing.onFortyMan = true;
      existing.onActiveRoster = false;
      continue;
    }

    const response = await fetch(
      `https://statsapi.mlb.com/api/v1/people/${transaction.playerId}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error(
        `Unable to retrieve player ${transaction.playerId}.`
      );
    }

    const data = (await response.json()) as {
      people?: MLBPerson[];
    };

    const person = data.people?.[0];

    if (!person || person.id !== transaction.playerId || !person.fullName) {
      throw new Error(
        `Invalid player details for ${transaction.playerId}.`
      );
    }

    const player: GMPlayer = {
      id: transaction.playerId,
      name: person.fullName,
      age: person.currentAge ?? null,
      position: person.primaryPosition?.abbreviation ?? "N/A",
      bats: person.batSide?.code ?? "—",
      throws: person.pitchHand?.code ?? "—",
      organizationId: teamId,
      rosterStatus: "40-man",
      onFortyMan: true,
      onActiveRoster: false,
      salaryMillions: null,
      salaryType: "unknown",
      contractStatus: "Unknown",
      prospectProjectionScore: null,
      prospectDevelopmentScore: null,
    };

    reconciled.push(player);
    byId.set(player.id, player);
  }

  if (new Set(reconciled.map((player) => player.id)).size !== reconciled.length) {
    throw new Error(`Duplicate players after reconciliation for team ${teamId}.`);
  }

  if (reconciled.filter((player) => player.onFortyMan).length > 40) {
    throw new Error(`Invalid reconciled 40-man roster for team ${teamId}.`);
  }

  return reconciled.map(
    cancelDeferredElectionOnRosterReturn
  );
}
