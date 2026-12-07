import type {
  GMUniverse,
} from "./universeTypes";

type Player = GMUniverse["players"][number];

export type GMContractYearStatus =
  | "unknown"
  | "invalid"
  | "future"
  | "guaranteed"
  | "option-protected"
  | "expired";

export type GMContractYearContinuity = {
  playerId: number;
  season: number;
  status: GMContractYearStatus;
  startSeason: number | null;
  endSeason: number | null;
  remainingGuaranteedYears: number | null;
  annualSalaryMillions: number | null;
  remainingGuaranteedMillions: number | null;
  protectedOptionYear: number | null;
};

export function evaluateContractYearContinuity(
  player: Player,
  season: number
): GMContractYearContinuity {
  if (
    !Number.isSafeInteger(season) ||
    season < 1876 ||
    season > 9999
  ) {
    throw new Error("Invalid contract reference season.");
  }

  const terms = player.contractTerms;

  const result: GMContractYearContinuity = {
    playerId: player.id,
    season,
    status: "unknown",
    startSeason: null,
    endSeason: null,
    remainingGuaranteedYears: null,
    annualSalaryMillions: null,
    remainingGuaranteedMillions: null,
    protectedOptionYear: null,
  };

  const option = player.contractOption;

  if (
    option &&
    Number.isSafeInteger(option.optionYear) &&
    option.optionYear >= season &&
    (
      option.status === "pending" ||
      option.status === "exercised"
    )
  ) {
    result.protectedOptionYear = option.optionYear;
  }

  if (!terms) {
    return result;
  }

  if (
    !Number.isSafeInteger(terms.startSeason) ||
    !Number.isSafeInteger(terms.endSeason) ||
    terms.startSeason < 1876 ||
    terms.endSeason > 9999 ||
    terms.endSeason < terms.startSeason ||
    !Number.isSafeInteger(terms.guaranteedYears) ||
    terms.guaranteedYears !==
      terms.endSeason - terms.startSeason + 1 ||
    !Number.isFinite(terms.annualSalaryMillions) ||
    terms.annualSalaryMillions <= 0
  ) {
    return {
      ...result,
      status: "invalid",
    };
  }

  const remaining = Math.max(
    0,
    terms.endSeason -
      Math.max(season, terms.startSeason) + 1
  );

  const commitment =
    remaining * terms.annualSalaryMillions;

  if (!Number.isFinite(commitment)) {
    return {
      ...result,
      status: "invalid",
    };
  }

  const status: GMContractYearStatus =
    season < terms.startSeason
      ? "future"
      : remaining > 0
        ? "guaranteed"
        : result.protectedOptionYear !== null
          ? "option-protected"
          : "expired";

  return {
    ...result,
    status,
    startSeason: terms.startSeason,
    endSeason: terms.endSeason,
    remainingGuaranteedYears: remaining,
    annualSalaryMillions: terms.annualSalaryMillions,
    remainingGuaranteedMillions:
      Math.round(commitment * 1000000) / 1000000,
  };
}

export function summarizeOrganizationContractYears(
  universe: GMUniverse,
  teamId: number
) {
  const team = universe.teams.find(
    entry => entry.id === teamId
  );

  if (!team) {
    throw new Error("Unknown contract organization.");
  }

  const players = universe.players.filter(
    player => player.organizationId === teamId
  );

  const playerIds = new Set(
    players.map(player => player.id)
  );

  if (
    playerIds.size !== players.length ||
    team.playerIds.length !== players.length ||
    new Set(team.playerIds).size !== team.playerIds.length ||
    team.playerIds.some(id => !playerIds.has(id))
  ) {
    throw new Error("Invalid organization contract ownership.");
  }

  const contracts = players.map(
    player =>
      evaluateContractYearContinuity(
        player,
        universe.season
      )
  );

  const knownCommitmentMillions = contracts.reduce(
    (sum, contract) =>
      sum + (contract.remainingGuaranteedMillions ?? 0),
    0
  );

  const unknownContracts = contracts.filter(
    contract => contract.status === "unknown"
  ).length;

  const invalidContracts = contracts.filter(
    contract => contract.status === "invalid"
  ).length;

  return {
    teamId,
    season: universe.season,
    contracts,
    knownCommitmentMillions:
      Math.round(knownCommitmentMillions * 1000000) /
      1000000,
    unknownContracts,
    invalidContracts,
    commitmentComplete:
      unknownContracts === 0 &&
      invalidContracts === 0,
    protectedOptions: contracts.filter(
      contract => contract.protectedOptionYear !== null
    ).length,
    expiredContracts: contracts.filter(
      contract => contract.status === "expired"
    ).length,
  };
}
