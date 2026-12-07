import {
  createSimulationRandom,
  sampleWeightedOutcome,
} from "./simulationRandom";

export type GMDraftLotteryTeam = {
  teamId: number;
  wins: number;
  losses: number;
  madePostseason: boolean;
  lotteryRestricted: boolean;
};

export type GMDraftLotteryOdds = {
  teamId: number;
  standingsRank: number;
  eligible: boolean;
  weight: number;
  firstPickProbability: number;
};

export type GMDraftLotteryResult = {
  season: number;
  source: "simulated";
  winningTeamIds: number[];
  odds: GMDraftLotteryOdds[];
};

const LOTTERY_WEIGHTS = [
  16.5, 16.5, 16.5,
  13.25, 10, 7.5,
  5.5, 3.9, 2.7,
  1.8, 1.4, 1.1,
  0.9, 0.76, 0.62,
  0.48, 0.36, 0.23,
];

export function evaluateDraftLotteryOdds(
  teams: readonly GMDraftLotteryTeam[]
): GMDraftLotteryOdds[] {
  if (
    teams.length !== 30 ||
    new Set(
      teams.map(team => team.teamId)
    ).size !== 30
  ) {
    throw new Error(
      "Draft lottery requires 30 unique organizations."
    );
  }

  for (const team of teams) {
    if (
      !Number.isSafeInteger(team.teamId) ||
      team.teamId <= 0 ||
      !Number.isSafeInteger(team.wins) ||
      !Number.isSafeInteger(team.losses) ||
      team.wins < 0 ||
      team.losses < 0 ||
      team.wins + team.losses <= 0 ||
      typeof team.madePostseason !== "boolean" ||
      typeof team.lotteryRestricted !== "boolean"
    ) {
      throw new Error("Invalid draft lottery team record.");
    }
  }

  const nonPostseason = teams
    .filter(team => !team.madePostseason)
    .sort((a, b) =>
      (
        a.wins / (a.wins + a.losses) -
        b.wins / (b.wins + b.losses)
      ) ||
      a.teamId - b.teamId
    );

  if (nonPostseason.length !== 18) {
    throw new Error(
      "Modern draft lottery requires 18 non-postseason teams."
    );
  }

  const entries = nonPostseason.map(
    (team, index) => ({
      teamId: team.teamId,
      standingsRank: index + 1,
      eligible: !team.lotteryRestricted,
      weight: team.lotteryRestricted
        ? 0
        : LOTTERY_WEIGHTS[index],
      firstPickProbability: 0,
    })
  );

  const totalWeight = entries.reduce(
    (total, entry) => total + entry.weight,
    0
  );

  if (
    entries.filter(entry => entry.eligible).length < 6 ||
    totalWeight <= 0
  ) {
    throw new Error(
      "Insufficient eligible draft lottery organizations."
    );
  }

  return entries.map(entry => ({
    ...entry,
    firstPickProbability:
      entry.weight / totalWeight,
  }));
}

export function simulateDraftLottery(
  season: number,
  teams: readonly GMDraftLotteryTeam[],
  franchiseSeed: string
): GMDraftLotteryResult {
  if (
    !Number.isSafeInteger(season) ||
    season < 2023
  ) {
    throw new Error("Invalid draft lottery season.");
  }

  if (!franchiseSeed.trim()) {
    throw new Error("Missing draft lottery seed.");
  }

  const odds = evaluateDraftLotteryOdds(teams);

  const random = createSimulationRandom(
    JSON.stringify([
      franchiseSeed,
      "draft-lottery",
      season,
    ])
  );

  let remaining = odds.filter(
    entry => entry.eligible
  );

  const winningTeamIds: number[] = [];

  for (let pick = 0; pick < 6; pick++) {
    const teamId = sampleWeightedOutcome(
      remaining.map(entry => ({
        value: entry.teamId,
        weight: entry.weight,
      })),
      random
    );

    winningTeamIds.push(teamId);

    remaining = remaining.filter(
      entry => entry.teamId !== teamId
    );
  }

  return {
    season,
    source: "simulated",
    winningTeamIds,
    odds,
  };
}
