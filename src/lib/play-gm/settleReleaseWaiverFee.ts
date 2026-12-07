import type { GMUniverse } from "./universeTypes";

export function settleReleaseWaiverFee(
  universe: GMUniverse,
  accountingId: string
): GMUniverse {
  const history =
    universe.releaseWaiverAcquisitionAccounting ?? [];

  const matches = history.filter(
    entry => entry.id === accountingId
  );

  if (matches.length !== 1) {
    throw new Error(
      "Release waiver accounting record is missing or duplicated."
    );
  }

  const entry = matches[0];

  if (entry.waiverFeeSettlementStatus !== "pending") {
    throw new Error(
      "Release waiver fee is not pending settlement."
    );
  }

  if (
    entry.waiverFeeSettlementDate !== undefined ||
    entry.waiverFeePayingTeamId !== undefined ||
    entry.waiverFeeReceivingTeamId !== undefined
  ) {
    throw new Error(
      "Pending waiver fee contains existing settlement information."
    );
  }

  if (
    !Number.isFinite(entry.waiverFeeMillions) ||
    entry.waiverFeeMillions <= 0
  ) {
    throw new Error("Invalid release waiver fee.");
  }

  function validDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const parsed = new Date(`${value}T00:00:00.000Z`);

    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }

  if (
    !validDate(universe.currentDate) ||
    !validDate(entry.acquisitionDate) ||
    universe.currentDate < entry.acquisitionDate
  ) {
    throw new Error(
      "Invalid release waiver fee settlement date."
    );
  }

  const releaseRecords =
    (universe.releaseWaiverRecords ?? []).filter(
      record => record.id === entry.releaseRecordId
    );

  if (
    releaseRecords.length !== 1 ||
    releaseRecords[0].status !== "claimed" ||
    releaseRecords[0].playerId !== entry.playerId ||
    releaseRecords[0].originatingTeamId !==
      entry.originatingTeamId ||
    releaseRecords[0].claimingTeamId !==
      entry.acquiringTeamId ||
    releaseRecords[0].resolvedDate !==
      entry.acquisitionDate
  ) {
    throw new Error(
      "Waiver fee requires a completed release waiver acquisition."
    );
  }

  const payingTeams = universe.teams.filter(
    team => team.id === entry.acquiringTeamId
  );

  const receivingTeams = universe.teams.filter(
    team => team.id === entry.originatingTeamId
  );

  if (
    payingTeams.length !== 1 ||
    receivingTeams.length !== 1 ||
    entry.acquiringTeamId === entry.originatingTeamId
  ) {
    throw new Error(
      "Invalid waiver fee settlement organizations."
    );
  }

  const payingTeam = payingTeams[0];
  const receivingTeam = receivingTeams[0];

  return {
    ...universe,

    releaseWaiverAcquisitionAccounting: history.map(
      record =>
        record.id === accountingId
          ? {
              ...record,
              waiverFeeSettlementStatus: "settled",
              waiverFeeSettlementDate:
                universe.currentDate,
              waiverFeePayingTeamId: payingTeam.id,
              waiverFeeReceivingTeamId:
                receivingTeam.id,
            }
          : record
    ),

    transactions: [
      ...universe.transactions,
      {
        id: crypto.randomUUID(),
        date: universe.currentDate,
        type: "roster-move",
        teamIds: [
          payingTeam.id,
          receivingTeam.id,
        ],
        playerIds: [entry.playerId],
        description:
          `${payingTeam.name} recorded a release waiver ` +
          `fee settlement of $${(
            entry.waiverFeeMillions * 1_000_000
          ).toFixed(2)} payable to ${receivingTeam.name}.`,
      },
    ],
  };
}
