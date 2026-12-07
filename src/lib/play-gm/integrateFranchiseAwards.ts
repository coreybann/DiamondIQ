import type {
  GMAwardLeague,
  GMAwardPosition,
  GMAwardsSeasonState,
  GMAwardCandidate,
} from "./awardsTypes";

import type { GMUniverse } from "./universeTypes";

import {
  evaluateMVPPlayer,
  type GMMVPPlayerInput,
} from "./evaluateMVPCandidates";

import {
  evaluateCyYoungPlayer,
} from "./evaluateCyYoungCandidates";

import {
  evaluateRookieAwardPlayer,
} from "./evaluateRookieAwardCandidates";

import {
  evaluateSilverSluggerPlayer,
  GM_SILVER_SLUGGER_POSITIONS,
} from "./evaluateSilverSluggerCandidates";

import {
  calculateAllLeagueLeaders,
} from "./calculateLeagueLeaders";

import {
  conductAwardVoting,
} from "./conductAwardVoting";

import {
  evaluateAllStarCandidates,
} from "./selectAllStarPlayers";

import {
  constructAllStarRoster,
} from "./constructAllStarRoster";

import {
  simulateAllStarGame,
} from "./simulateAllStarGame";

import {
  archiveSeasonAwards,
  recordCareerAwardAchievements,
} from "./archiveSeasonAwards";

const AL_TEAMS = [
  108, 110, 111, 114, 116,
  117, 118, 133, 136, 139,
  140, 141, 142, 145, 147,
];

const NL_TEAMS = [
  109, 112, 113, 115, 119,
  120, 121, 134, 135, 137,
  138, 143, 144, 146, 158,
];

const leagues: GMAwardLeague[] = ["AL", "NL"];

function leagueForTeam(
  teamId: number
): GMAwardLeague | null {
  if (AL_TEAMS.includes(teamId)) return "AL";
  if (NL_TEAMS.includes(teamId)) return "NL";
  return null;
}

function normalizePosition(
  position: string
): GMAwardPosition | null {
  const value = position.toUpperCase();

  if (["SP", "RP", "CP", "P"].includes(value)) {
    return "P";
  }

  return [
    "C", "1B", "2B", "3B", "SS",
    "LF", "CF", "RF", "OF", "DH", "UTIL",
  ].includes(value)
    ? value as GMAwardPosition
    : null;
}

export function buildFranchiseAwardInputs(
  universe: GMUniverse
): GMMVPPlayerInput[] {
  const statistics =
    universe.gameSimulation?.seasonStatistics;

  if (
    !statistics ||
    statistics.season !== universe.season
  ) {
    return [];
  }

  const batting =
    statistics.batting["regular-season"];

  const pitching =
    statistics.pitching["regular-season"];

  const identities = new Map(
    universe.players.map(player => [
      player.id,
      {
        name: player.name,
        position: player.position,
      },
    ])
  );

  for (
    const career of
    universe.playerCareerHistory?.players ?? []
  ) {
    if (!identities.has(career.identity.playerId)) {
      identities.set(
        career.identity.playerId,
        {
          name: career.identity.name,
          position: career.identity.position,
        }
      );
    }
  }

  type Batting = typeof batting[number];
  type Pitching = typeof pitching[number];

  type Group = {
    batting: Batting[];
    pitching: Pitching[];
    playerId: number;
    league: GMAwardLeague;
  };

  const groups = new Map<string, Group>();
  const observedGames = new Map<number, number>();

  function getGroup(
    playerId: number,
    teamId: number
  ): Group | null {
    const league = leagueForTeam(teamId);

    if (!league) return null;

    const key = league + ":" + playerId;

    let group = groups.get(key);

    if (!group) {
      group = {
        playerId,
        league,
        batting: [],
        pitching: [],
      };

      groups.set(key, group);
    }

    return group;
  }

  for (const row of batting) {
    getGroup(
      row.playerId,
      row.teamId
    )?.batting.push(row);

    observedGames.set(
      row.teamId,
      Math.max(
        observedGames.get(row.teamId) ?? 0,
        row.games
      )
    );
  }

  for (const row of pitching) {
    getGroup(
      row.playerId,
      row.teamId
    )?.pitching.push(row);

    observedGames.set(
      row.teamId,
      Math.max(
        observedGames.get(row.teamId) ?? 0,
        row.games
      )
    );
  }

  const result: GMMVPPlayerInput[] = [];

  for (const group of groups.values()) {
    const identity = identities.get(group.playerId);

    if (!identity) continue;

    const workload = new Map<number, number>();

    for (const row of group.batting) {
      workload.set(
        row.teamId,
        (workload.get(row.teamId) ?? 0) +
          row.plateAppearances
      );
    }

    for (const row of group.pitching) {
      workload.set(
        row.teamId,
        (workload.get(row.teamId) ?? 0) +
          row.outsRecorded
      );
    }

    const teamId = [...workload.entries()]
      .sort(
        (a, b) =>
          b[1] - a[1] ||
          a[0] - b[0]
      )[0][0];

    const b = group.batting.length
      ? {...group.batting[0], teamId}
      : null;

    if (b) {
      for (const row of group.batting.slice(1)) {
        b.games += row.games;
        b.plateAppearances += row.plateAppearances;
        b.atBats += row.atBats;
        b.runs += row.runs;
        b.hits += row.hits;
        b.singles += row.singles;
        b.doubles += row.doubles;
        b.triples += row.triples;
        b.homeRuns += row.homeRuns;
        b.runsBattedIn += row.runsBattedIn;
        b.walks += row.walks;
        b.strikeouts += row.strikeouts;
        b.hitByPitch += row.hitByPitch;
        b.totalBases += row.totalBases;
      }
    }

    const p = group.pitching.length
      ? {...group.pitching[0], teamId}
      : null;

    if (p) {
      for (const row of group.pitching.slice(1)) {
        p.games += row.games;
        p.battersFaced += row.battersFaced;
        p.outsRecorded += row.outsRecorded;
        p.hitsAllowed += row.hitsAllowed;
        p.runsAllowed += row.runsAllowed;
        p.walksAllowed += row.walksAllowed;
        p.strikeouts += row.strikeouts;
        p.homeRunsAllowed += row.homeRunsAllowed;
        p.hitBatters += row.hitBatters;
      }
    }

    const teamGames = Math.max(
      observedGames.get(teamId) ?? 0,
      b?.games ?? 0,
      p?.games ?? 0
    );

    result.push({
      playerId: group.playerId,
      playerName: identity.name,
      teamId,
      league: group.league,
      position: normalizePosition(identity.position),
      teamGames,
      batting: b,
      pitching: p,
    });
  }

  return result.sort(
    (a, b) =>
      a.league.localeCompare(b.league) ||
      a.playerId - b.playerId
  );
}

export function integrateFranchiseAwards(
  universe: GMUniverse,
  finalizeSeason = false
): GMUniverse {
  const season = universe.season;
  const date = universe.currentDate;

  const existing =
    universe.awards?.season === season
      ? universe.awards
      : undefined;

  if (existing?.status === "completed") {
    return universe;
  }

  const state: GMAwardsSeasonState = existing
    ? structuredClone(existing)
    : {
        modelVersion: 1,
        season,
        initializedDate: date,
        status: "tracking",
        candidates: [],
        results: [],
        leagueLeaders: [],
        allStar: {
          season,
          gameDate: season + "-07-15",
          hostTeamId: null,
          status: "scheduled",
          selections: [],
          result: null,
        },
      };

  const selectionDate = season + "-07-07";
  const gameDate = state.allStar.gameDate;

  const refresh =
    finalizeSeason ||
    date.endsWith("-01") ||
    date.endsWith("-07") ||
    date.endsWith("-15");

  if (!refresh) {
    return existing
      ? universe
      : {...universe, awards: state};
  }

  const players = buildFranchiseAwardInputs(
    universe
  );

  state.leagueLeaders =
    calculateAllLeagueLeaders(players, season);

  const candidates: GMAwardCandidate[] = [];

  for (const player of players) {
    candidates.push({
      ...evaluateMVPPlayer(player),
      position: null,
    });

    candidates.push({
      ...evaluateCyYoungPlayer(player),
      position: null,
    });

    candidates.push(
      evaluateSilverSluggerPlayer(player)
    );

    candidates.push(
      evaluateRookieAwardPlayer({
        ...player,
        priorAtBats: null,
        priorPitchingOuts: null,
        priorActiveRosterDays: null,
      })
    );
  }

  state.candidates = candidates;

  const seed =
    universe.initializedAt + ":" + season;

  if (
    date >= selectionDate &&
    gameDate !== null &&
    date <= gameDate &&
    state.allStar.status !== "completed"
  ) {
    const currentPlayers = new Map(
      universe.players.map(player => [
        player.id,
        player,
      ])
    );

    const allStarPlayers: GMMVPPlayerInput[] = [];

    for (const player of players) {
      const current = currentPlayers.get(
        player.playerId
      );

      if (
        !current ||
        current.organizationId === null ||
        !current.onActiveRoster ||
        current.rosterStatus === "injured" ||
        leagueForTeam(current.organizationId) !==
          player.league
      ) {
        continue;
      }

      const teamId = current.organizationId;

      allStarPlayers.push({
        ...player,
        teamId,
        batting: player.batting
          ? {...player.batting, teamId}
          : null,
        pitching: player.pitching
          ? {...player.pitching, teamId}
          : null,
      });
    }

    const rosters = leagues.map(league =>
      constructAllStarRoster(
        allStarPlayers,
        league,
        league === "AL" ? AL_TEAMS : NL_TEAMS,
        date
      )
    );

    state.allStar.selections =
      rosters.flatMap(roster => roster.selections);

    state.allStar.status =
      rosters.every(roster => roster.complete)
        ? "rosters-finalized"
        : "selection";

    if (
      date === gameDate &&
      state.allStar.status === "rosters-finalized"
    ) {
      state.allStar = simulateAllStarGame({
        state: state.allStar,
        candidates: leagues.flatMap(
          league =>
            evaluateAllStarCandidates(
              allStarPlayers,
              league
            )
        ),
        seed,
        currentDate: date,
      });
    }
  }

  if (!finalizeSeason) {
    return {
      ...universe,
      awards: state,
    };
  }

  state.results = [];

  for (const league of leagues) {
    for (const awardType of [
      "mvp",
      "cy-young",
      "rookie-of-the-year",
    ] as const) {
      state.results.push(
        ...conductAwardVoting(candidates, {
          season,
          league,
          awardType,
          position: null,
          announcedDate: date,
          seed,
        }).awards
      );
    }

    for (
      const position of GM_SILVER_SLUGGER_POSITIONS
    ) {
      state.results.push(
        ...conductAwardVoting(candidates, {
          season,
          league,
          awardType: "silver-slugger",
          position,
          announcedDate: date,
          seed,
        }).awards
      );
    }
  }

  state.status = "completed";

  const awardsHistory = archiveSeasonAwards(
    universe.awardsHistory,
    state,
    date
  );

  const playerCareerHistory =
    universe.playerCareerHistory
      ? recordCareerAwardAchievements(
          universe.playerCareerHistory,
          awardsHistory
        )
      : undefined;

  return {
    ...universe,
    awards: state,
    awardsHistory,
    playerCareerHistory,
  };
}
