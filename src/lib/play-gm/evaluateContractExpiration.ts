import type { GMUniverse } from "./universeTypes";
import dataset from "../../../data/play-gm/player-contract-control-2027.json";

const contracts = new Map(
  dataset.records.map(record => [
    record.playerId,
    record,
  ])
);

export function evaluateContractExpiration(
  universe: GMUniverse,
  teamId: number,
  playerId: number
) {
  const blocked = (reason: string) => ({
    eligible: false as const,
    reason,
  });

  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  const player = universe.players.find(
    entry => entry.id === playerId
  );

  if (
    !team ||
    !player ||
    player.organizationId !== teamId ||
    !team.playerIds.includes(playerId)
  ) {
    return blocked("Invalid player ownership.");
  }

  if (
    player.rosterStatus === "free-agent" ||
    player.rosterStatus === "designated-for-assignment" ||
    universe.dfaRecords?.some(record =>
      record.playerId === playerId &&
      record.resolvedDate === null
    )
  ) {
    return blocked("Player has an ineligible roster status.");
  }

  const terms = player.contractTerms;

  if (terms) {
    if (
      !Number.isSafeInteger(terms.startSeason) ||
      !Number.isSafeInteger(terms.endSeason) ||
      terms.endSeason < terms.startSeason ||
      !Number.isFinite(terms.annualSalaryMillions) ||
      terms.annualSalaryMillions <= 0
    ) {
      return blocked("Invalid persistent contract terms.");
    }

    if (terms.endSeason >= universe.season) {
      return blocked("Guaranteed contract remains active.");
    }

    const option = player.contractOption;

    if (
      option &&
      option.optionYear >= universe.season &&
      (
        option.status === "pending" ||
        option.status === "exercised"
      )
    ) {
      return blocked(
        "Contract option prevents expiration."
      );
    }

    const serviceDays =
      player.assignmentRights?.majorLeagueServiceDays;

    if (
      serviceDays == null ||
      !Number.isSafeInteger(serviceDays) ||
      serviceDays < 6 * 172
    ) {
      return blocked(
        "Post-contract free agency eligibility requires review."
      );
    }

    return {
      eligible: true as const,
      playerId,
      teamId,
      contractEndYear: terms.endSeason,
      serviceDays,
      reason: "Persistent guaranteed contract has expired.",
    };
  }

  if (universe.season !== dataset.season) {
    return blocked(
      "Historical contract snapshot does not cover this season."
    );
  }

  if (
    universe.transactions.some(transaction =>
      transaction.type === "signing" &&
      transaction.playerIds.includes(playerId)
    )
  ) {
    return blocked(
      "Player has signed a contract during gameplay."
    );
  }

  const contract = contracts.get(playerId);

  if (
    !contract ||
    contract.contractControl !== "guaranteed" ||
    contract.endYear === null
  ) {
    return blocked(
      "Confirmed guaranteed contract expiration unavailable."
    );
  }

  if (contract.endYear >= universe.season) {
    return blocked("Guaranteed contract remains active.");
  }

  const option = player.contractOption;

  if (option && option.optionYear >= universe.season) {
    if (option.status === "pending") {
      return blocked("Contract option decision remains pending.");
    }

    if (option.status === "exercised") {
      return blocked("Contract option has been exercised.");
    }
  }

  const serviceDays =
    player.assignmentRights?.majorLeagueServiceDays;

  if (
    serviceDays == null ||
    !Number.isSafeInteger(serviceDays) ||
    serviceDays < 6 * 172
  ) {
    return blocked(
      "Standard free agency eligibility requires review."
    );
  }

  return {
    eligible: true as const,
    playerId,
    teamId,
    contractEndYear: contract.endYear,
    serviceDays,
    reason:
      "Guaranteed contract has expired and standard free agency service threshold is satisfied.",
  };
}
