import type {
  GMAwardCandidate,
  GMAwardLeague,
  GMAwardPosition,
  GMAwardType,
  GMAwardResult,
  GMAwardVoteResult,
} from "./awardsTypes";

import {
  createSimulationRandom,
} from "./simulationRandom";

export const GM_AWARD_BALLOT_POINTS: Record<
  GMAwardType,
  readonly number[]
> = {
  "mvp": [14, 9, 8, 7, 6, 5, 4, 3, 2, 1],
  "cy-young": [7, 4, 3, 2, 1],
  "rookie-of-the-year": [5, 3, 1],
  "silver-slugger": [5, 3, 1],
  "gold-glove": [5, 3, 1],
};

export type GMAwardVotingInput = {
  season: number;
  league: GMAwardLeague;
  awardType: GMAwardType;
  position: GMAwardPosition | null;
  announcedDate: string;
  seed: string;
  voterCount?: number;
};

export type GMAwardVotingOutcome = {
  ballots: number[][];
  votingResults: GMAwardVoteResult[];
  awards: GMAwardResult[];
};

export function conductAwardVoting(
  candidates: readonly GMAwardCandidate[],
  input: GMAwardVotingInput
): GMAwardVotingOutcome {
  const voterCount = input.voterCount ?? 30;

  if (
    !Number.isSafeInteger(input.season) ||
    input.season <= 0 ||
    !Number.isSafeInteger(voterCount) ||
    voterCount <= 0 ||
    voterCount > 1000 ||
    !input.seed.trim() ||
    !input.announcedDate
  ) {
    throw new Error("Invalid award voting parameters.");
  }

  const date = new Date(input.announcedDate);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !==
      input.announcedDate
  ) {
    throw new Error("Invalid award announcement date.");
  }

  const positional =
    input.awardType === "silver-slugger" ||
    input.awardType === "gold-glove";

  if (positional !== (input.position !== null)) {
    throw new Error("Invalid award position.");
  }

  const pool = candidates
    .filter(candidate =>
      candidate.eligible &&
      candidate.league === input.league &&
      candidate.awardType === input.awardType &&
      candidate.position === input.position
    )
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.playerId - b.playerId
    );

  const seen = new Set<number>();

  for (const candidate of pool) {
    if (
      !Number.isFinite(candidate.score) ||
      !Number.isSafeInteger(candidate.playerId) ||
      candidate.playerId <= 0
    ) {
      throw new Error("Invalid award candidate.");
    }

    if (seen.has(candidate.playerId)) {
      throw new Error("Duplicate award candidate.");
    }

    seen.add(candidate.playerId);
  }

  if (pool.length === 0) {
    return {
      ballots: [],
      votingResults: [],
      awards: [],
    };
  }

  const points =
    GM_AWARD_BALLOT_POINTS[input.awardType];

  const random = createSimulationRandom([
    input.seed,
    input.season,
    input.league,
    input.awardType,
    input.position ?? "overall",
  ].join(":"));

  const highestScore = pool[0].score;
  const lowestScore = pool[pool.length - 1].score;

  const scoreScale = Math.max(
    1,
    highestScore - lowestScore
  );

  const variation = scoreScale * 0.12;

  const ballots: number[][] = [];

  const totals = new Map<
    number,
    GMAwardVoteResult
  >();

  for (const candidate of pool) {
    totals.set(candidate.playerId, {
      playerId: candidate.playerId,
      firstPlaceVotes: 0,
      totalPoints: 0,
      rank: 0,
    });
  }

  for (let voter = 0; voter < voterCount; voter++) {
    const ballot = pool
      .map(candidate => ({
        playerId: candidate.playerId,
        voterScore:
          candidate.score +
          (random() * 2 - 1) * variation,
      }))
      .sort(
        (a, b) =>
          b.voterScore - a.voterScore ||
          a.playerId - b.playerId
      )
      .slice(0, points.length)
      .map(candidate => candidate.playerId);

    ballots.push(ballot);

    ballot.forEach((playerId, index) => {
      const total = totals.get(playerId)!;

      total.totalPoints += points[index];

      if (index === 0) {
        total.firstPlaceVotes++;
      }
    });
  }

  const scores = new Map(
    pool.map(candidate => [
      candidate.playerId,
      candidate.score,
    ])
  );

  const votingResults = [...totals.values()]
    .filter(result => result.totalPoints > 0)
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.firstPlaceVotes - a.firstPlaceVotes ||
        scores.get(b.playerId)! -
          scores.get(a.playerId)! ||
        a.playerId - b.playerId
    )
    .map((result, index) => ({
      ...result,
      rank: index + 1,
    }));

  const winnerCount =
    input.awardType === "silver-slugger" &&
    input.position === "OF"
      ? 3
      : 1;

  const awards: GMAwardResult[] =
    votingResults
      .slice(0, winnerCount)
      .map((result, index) => {
        const winner = pool.find(
          candidate =>
            candidate.playerId === result.playerId
        )!;

        return {
          id: [
            input.season,
            input.league,
            input.awardType,
            input.position ?? "overall",
            index + 1,
          ].join(":"),
          season: input.season,
          league: input.league,
          awardType: input.awardType,
          position: input.position,
          announcedDate: input.announcedDate,
          winnerPlayerId: winner.playerId,
          winnerPlayerName: winner.playerName,
          winnerTeamId: winner.teamId,
          votingResults: structuredClone(
            votingResults
          ),
        };
      });

  return {
    ballots,
    votingResults,
    awards,
  };
}
