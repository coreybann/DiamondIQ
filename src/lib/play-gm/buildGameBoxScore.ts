import type {
  GMSimulatedGame,
} from "./simulateBaseballGame";

export type GMBattingBoxScore = {
  playerId: number;
  plateAppearances: number;
  atBats: number;
  runs: number;
  hits: number;
  singles: number;
  doubles: number;
  triples: number;
  homeRuns: number;
  runsBattedIn: number;
  walks: number;
  strikeouts: number;
  hitByPitch: number;
  totalBases: number;
};

export type GMPitchingBoxScore = {
  playerId: number;
  battersFaced: number;
  outsRecorded: number;
  hitsAllowed: number;
  runsAllowed: number;
  walksAllowed: number;
  strikeouts: number;
  homeRunsAllowed: number;
  hitBatters: number;
};

export type GMTeamBoxScore = {
  batting: GMBattingBoxScore[];
  pitching: GMPitchingBoxScore[];
};

export type GMGameBoxScore = {
  gameId: string;
  home: GMTeamBoxScore;
  away: GMTeamBoxScore;
};

export function buildGameBoxScore(
  game: GMSimulatedGame
): GMGameBoxScore {
  const homeBatting = new Map<number, GMBattingBoxScore>();
  const awayBatting = new Map<number, GMBattingBoxScore>();
  const homePitching = new Map<number, GMPitchingBoxScore>();
  const awayPitching = new Map<number, GMPitchingBoxScore>();

  function getBatter(
    map: Map<number, GMBattingBoxScore>,
    playerId: number
  ): GMBattingBoxScore {
    let row = map.get(playerId);

    if (!row) {
      row = {
        playerId,
        plateAppearances: 0,
        atBats: 0,
        runs: 0,
        hits: 0,
        singles: 0,
        doubles: 0,
        triples: 0,
        homeRuns: 0,
        runsBattedIn: 0,
        walks: 0,
        strikeouts: 0,
        hitByPitch: 0,
        totalBases: 0,
      };

      map.set(playerId, row);
    }

    return row;
  }

  function getPitcher(
    map: Map<number, GMPitchingBoxScore>,
    playerId: number
  ): GMPitchingBoxScore {
    let row = map.get(playerId);

    if (!row) {
      row = {
        playerId,
        battersFaced: 0,
        outsRecorded: 0,
        hitsAllowed: 0,
        runsAllowed: 0,
        walksAllowed: 0,
        strikeouts: 0,
        homeRunsAllowed: 0,
        hitBatters: 0,
      };

      map.set(playerId, row);
    }

    return row;
  }

  for (const inning of game.innings) {
    const halves = [
      {
        half: inning.top,
        batting: awayBatting,
        pitching: homePitching,
      },
      {
        half: inning.bottom,
        batting: homeBatting,
        pitching: awayPitching,
      },
    ];

    for (const { half, batting, pitching } of halves) {
      if (!half) continue;

      const responsiblePitchers = new Map<number, number>();

      for (const event of half.events) {
        const batter = getBatter(
          batting, event.batterId
        );

        const pitcher = getPitcher(
          pitching, event.pitcherId
        );

        batter.plateAppearances++;
        batter.runsBattedIn += event.runsBattedIn;

        pitcher.battersFaced++;
        pitcher.outsRecorded +=
          event.outsAfter - event.outsBefore;

        for (const runnerId of event.basesBefore) {
          if (
            runnerId !== null &&
            !responsiblePitchers.has(runnerId)
          ) {
            responsiblePitchers.set(
              runnerId, event.pitcherId
            );
          }
        }

        responsiblePitchers.set(
          event.batterId, event.pitcherId
        );

        if (event.outcome === "walk") {
          batter.walks++;
          pitcher.walksAllowed++;
        } else if (event.outcome === "hit-by-pitch") {
          batter.hitByPitch++;
          pitcher.hitBatters++;
        } else {
          batter.atBats++;
        }

        switch (event.outcome) {
          case "strikeout":
            batter.strikeouts++;
            pitcher.strikeouts++;
            break;

          case "single":
            batter.hits++;
            batter.singles++;
            batter.totalBases++;
            pitcher.hitsAllowed++;
            break;

          case "double":
            batter.hits++;
            batter.doubles++;
            batter.totalBases += 2;
            pitcher.hitsAllowed++;
            break;

          case "triple":
            batter.hits++;
            batter.triples++;
            batter.totalBases += 3;
            pitcher.hitsAllowed++;
            break;

          case "home-run":
            batter.hits++;
            batter.homeRuns++;
            batter.totalBases += 4;
            pitcher.hitsAllowed++;
            pitcher.homeRunsAllowed++;
            break;
        }

        for (const playerId of event.scoringPlayerIds) {
          getBatter(batting, playerId).runs++;

          const responsibleId =
            responsiblePitchers.get(playerId) ??
            event.pitcherId;

          getPitcher(
            pitching, responsibleId
          ).runsAllowed++;

          responsiblePitchers.delete(playerId);
        }
      }
    }
  }

  return {
    gameId: game.gameId,
    home: {
      batting: [...homeBatting.values()],
      pitching: [...homePitching.values()],
    },
    away: {
      batting: [...awayBatting.values()],
      pitching: [...awayPitching.values()],
    },
  };
}
