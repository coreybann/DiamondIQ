import type {
  GMPostseasonLeague,
} from "./postseasonTypes";

import {
  MLB_POSTSEASON_DIVISIONS,
  getPostseasonTeamDivision,
} from "./postseasonLeagueAlignment";

export type GMPostseasonQualificationRecord = {
  teamId: number;
  wins: number;
  losses: number;
  runsScored: number;
  runsAllowed: number;
};

export type GMPostseasonQualificationCandidate =
  GMPostseasonQualificationRecord & {
    league: GMPostseasonLeague;
    divisionId: number;
    qualification: "division-winner" | "wild-card";
  };

export function comparePostseasonRecords(
  a: GMPostseasonQualificationRecord,
  b: GMPostseasonQualificationRecord
): number {
  const aGames = a.wins + a.losses;
  const bGames = b.wins + b.losses;

  const percentageDifference =
    b.wins * aGames -
    a.wins * bGames;

  if (percentageDifference !== 0) {
    return percentageDifference;
  }

  const runDifference =
    (b.runsScored - b.runsAllowed) -
    (a.runsScored - a.runsAllowed);

  return runDifference || a.teamId - b.teamId;
}

export function evaluatePostseasonQualification(
  records: readonly GMPostseasonQualificationRecord[]
) {
  if (
    records.length !== 30 ||
    new Set(
      records.map(record => record.teamId)
    ).size !== 30
  ) {
    throw new Error(
      "Qualification requires 30 unique MLB standings records."
    );
  }

  for (const record of records) {
    getPostseasonTeamDivision(record.teamId);

    for (const value of [
      record.wins,
      record.losses,
      record.runsScored,
      record.runsAllowed,
    ]) {
      if (
        !Number.isSafeInteger(value) ||
        value < 0
      ) {
        throw new Error("Invalid regular-season standings.");
      }
    }

    if (record.wins + record.losses !== 162) {
      throw new Error(
        "Regular-season schedule is incomplete."
      );
    }
  }

  const totalWins = records.reduce(
    (sum, record) => sum + record.wins,
    0
  );

  const totalLosses = records.reduce(
    (sum, record) => sum + record.losses,
    0
  );

  if (totalWins !== totalLosses) {
    throw new Error(
      "League wins and losses are inconsistent."
    );
  }

  const divisionWinners:
    GMPostseasonQualificationCandidate[] = [];

  const wildCards:
    GMPostseasonQualificationCandidate[] = [];

  for (const division of MLB_POSTSEASON_DIVISIONS) {
    const ranked = records
      .filter(record =>
        division.teamIds.includes(record.teamId)
      )
      .sort(comparePostseasonRecords);

    if (ranked.length !== 5) {
      throw new Error("Incomplete MLB division.");
    }

    divisionWinners.push({
      ...ranked[0],
      league: division.league,
      divisionId: division.id,
      qualification: "division-winner",
    });
  }

  const winnerIds = new Set(
    divisionWinners.map(team => team.teamId)
  );

  for (const league of ["AL", "NL"] as const) {
    const ranked = records
      .filter(record =>
        !winnerIds.has(record.teamId) &&
        getPostseasonTeamDivision(
          record.teamId
        ).league === league
      )
      .sort(comparePostseasonRecords)
      .slice(0, 3);

    for (const record of ranked) {
      wildCards.push({
        ...record,
        league,
        divisionId:
          getPostseasonTeamDivision(record.teamId).id,
        qualification: "wild-card",
      });
    }
  }

  const qualifiers = [
    ...divisionWinners,
    ...wildCards,
  ];

  const qualifiedIds = new Set(
    qualifiers.map(team => team.teamId)
  );

  return {
    divisionWinners,
    wildCards,
    qualifiers,
    eliminatedTeamIds: records
      .filter(record =>
        !qualifiedIds.has(record.teamId)
      )
      .map(record => record.teamId)
      .sort((a, b) => a - b),
    tiebreakerSource:
      "provisional-run-differential" as const,
  };
}
