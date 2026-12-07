"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import * as storage from "@/lib/play-gm/franchiseStorage";

import {
  updateFranchiseUniverse,
} from "@/lib/play-gm/updateFranchiseUniverse";

import {
  GM_MINOR_LEAGUE_LEVELS,
  type GMMinorLeagueLevel,
} from "@/lib/play-gm/minorLeagueSimulationTypes";

import {
  synchronizeMinorLeagueAssignments,
} from "@/lib/play-gm/manageMinorLeagueAssignments";

import {
  getMinorLeagueStandings,
  getMinorLeagueBattingLeaderboard,
  getMinorLeaguePitchingLeaderboard,
} from "@/lib/play-gm/minorLeagueStandings";

import {
  getMinorLeagueMovementRecommendations,
} from "@/lib/play-gm/evaluateMinorLeagueMovement";

import {
  moveHumanMinorLeaguePlayer,
} from "@/lib/play-gm/moveMinorLeaguePlayer";

import {
  getMinorLeagueCareerStatistics,
  getMinorLeagueCareerTotals,
} from "@/lib/play-gm/minorLeagueSeasonHistory";

type FranchiseSave = NonNullable<
  Awaited<ReturnType<typeof storage.getFranchise>>
>;

type Tab =
  | "Roster"
  | "Batting"
  | "Pitching"
  | "Standings"
  | "Recommendations"
  | "Career";

const tabs: Tab[] = [
  "Roster",
  "Batting",
  "Pitching",
  "Standings",
  "Recommendations",
  "Career",
];

function format(
  value: number | null | undefined,
  digits = 3
) {
  return value === null || value === undefined
    ? "—"
    : value.toFixed(digits);
}

export default function MinorLeaguePage() {
  const params = useParams<{ id: string }>();

  const [save, setSave] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const [level, setLevel] =
    useState<GMMinorLeagueLevel>("AAA");

  const [tab, setTab] = useState<Tab>("Roster");

  const [scope, setScope] =
    useState<"organization" | "league">(
      "organization"
    );

  const [selectedPlayer, setSelectedPlayer] =
    useState<number | null>(null);

  const [minimumPA, setMinimumPA] = useState(0);
  const [minimumIP, setMinimumIP] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const franchise =
          await storage.getFranchise(params.id);

        if (!cancelled) {
          setSave(franchise ?? null);
        }
      } catch (error) {
        if (!cancelled) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to load franchise."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  if (loading) {
    return (
      <main className="p-8 text-white">
        Loading Minor League Operations...
      </main>
    );
  }

  if (!save?.universe) {
    return (
      <main className="p-8 text-white">
        <p>{message || "Franchise unavailable."}</p>

        <Link href="/play-gm">
          Return to Play GM
        </Link>
      </main>
    );
  }

  const universe =
    synchronizeMinorLeagueAssignments(
      save.universe
    );

  const state = universe.minorLeagueSimulation!;

  const players = new Map(
    universe.players.map(player => [
      player.id, player
    ])
  );

  const teams = new Map(
    universe.teams.map(team => [
      team.id, team
    ])
  );

  const playerName = (id: number) =>
    players.get(id)?.name ?? "Player " + id;

  const teamName = (id: number) =>
    teams.get(id)?.abbreviation ?? String(id);

  const manualManagement =
    universe.managementResponsibilitySettings
      ?.assignments.rosterManagement !== "automatic";

  const roster = state.assignments.filter(
    assignment =>
      assignment.organizationId === save.teamId &&
      assignment.level === level
  );

  const batting =
    getMinorLeagueBattingLeaderboard(
      universe, level, minimumPA
    ).filter(
      record =>
        scope === "league" ||
        record.organizationId === save.teamId
    );

  const pitching =
    getMinorLeaguePitchingLeaderboard(
      universe, level, minimumIP * 3
    ).filter(
      record =>
        scope === "league" ||
        record.organizationId === save.teamId
    );

  const standings =
    getMinorLeagueStandings(universe, level);

  const recommendations =
    tab === "Recommendations"
      ? getMinorLeagueMovementRecommendations(
          universe, save.teamId
        ).filter(
          record => record.currentLevel === level
        )
      : [];

  const career =
    selectedPlayer === null
      ? []
      : getMinorLeagueCareerStatistics(
          universe, selectedPlayer
        );

  const careerTotals =
    selectedPlayer === null
      ? null
      : getMinorLeagueCareerTotals(
          universe, selectedPlayer
        );

  async function movePlayer(
    playerId: number,
    destination: GMMinorLeagueLevel
  ) {
    if (!save || busy) return;

    setBusy(true);
    setMessage("");

    try {
      await updateFranchiseUniverse(
        save.id,
        current =>
          moveHumanMinorLeaguePlayer(
            current,
            save.teamId,
            save.teamId,
            playerId,
            destination
          ),
        save.revision
      );

      const updated =
        await storage.getFranchise(save.id);

      setSave(updated ?? null);

      setMessage(
        playerName(playerId) +
        " assigned to " + destination + "."
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Affiliate movement failed."
      );
    } finally {
      setBusy(false);
    }
  }

  function openCareer(playerId: number) {
    setSelectedPlayer(playerId);
    setTab("Career");
  }

  const panel =
    "gm-panel gm-minors-panel";

  const button =
    "gm-button";

  const cell = "whitespace-nowrap px-3 py-3 text-left";

  function table(
    headers: string[],
    rows: React.ReactNode[][]
  ) {
    return (
      <div className="gm-minors-table-scroll">
        <table className="gm-table gm-minors-table">
          <thead className="text-slate-400">
            <tr>
              {headers.map((header, index) => (
                <th key={index} className={cell}>
                  {header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, index) => (
              <tr
                key={index}
                className="border-t border-white/10"
              >
                {row.map((value, column) => (
                  <td key={column} className={cell}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {rows.length === 0 && (
          <p className="gm-minors-empty">
            No records available yet.
          </p>
        )}
      </div>
    );
  }

  return (
    <main className="gm-content gm-minors-screen space-y-6">

      <Link
        href={"/play-gm/franchise/" + params.id}
        className="gm-button"
      >
        Return to Headquarters
      </Link>

      <header>
        <p className="gm-eyebrow">
          {save.teamName} · {universe.season}
        </p>

        <h1 className="gm-heading gm-minors-title">
          Minor League Operations
        </h1>

        <p className="mt-2 text-slate-400">
          Manage affiliates, monitor prospect performance
          and evaluate player development.
        </p>
      </header>

      <div className="gm-minors-overview">
        {[
          [
            "Minor League Players",
            state.assignments.filter(
              record => record.organizationId === save.teamId
            ).length
          ],
          ["Affiliate Levels", GM_MINOR_LEAGUE_LEVELS.length],
          ["Selected Affiliate", level],
          [
            "Roster Management",
            manualManagement ? "Manual" : "Automatic"
          ],
        ].map(([label, value]) => (
          <div key={label} className="gm-panel gm-minors-metric">
            <div className="gm-stat-label">{label}</div>
            <div className="gm-stat-value">{value}</div>
          </div>
        ))}
      </div>

      <div className="gm-minors-affiliates">
        {GM_MINOR_LEAGUE_LEVELS.map(affiliate => (
          <button
            key={affiliate}
            onClick={() => setLevel(affiliate)}
            aria-pressed={level === affiliate}
            className={
              "gm-tile gm-minors-affiliate" +
              (level === affiliate ? " is-selected" : "")
            }
          >
            <div className="gm-section-heading">
              {affiliate}
            </div>

            <div className="mt-1 text-sm text-slate-400">
              {state.assignments.filter(
                record =>
                  record.organizationId === save.teamId &&
                  record.level === affiliate
              ).length} players
            </div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map(item => (
          <button
            key={item}
            onClick={() => setTab(item)}
            aria-pressed={tab === item}
            className={
              "gm-button gm-minors-tab" +
              (tab === item ? " gm-button-primary" : "")
            }
          >
            {item}
          </button>
        ))}
      </div>

      <div className={panel}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="gm-section-heading">
            {level} — {tab}
          </h2>

          {(tab === "Batting" || tab === "Pitching") && (
            <div className="flex flex-wrap gap-3">
              <select
                className="gm-game-input"
                value={scope}
                onChange={event =>
                  setScope(
                    event.target.value as
                      "organization" | "league"
                  )
                }
              >
                <option value="organization">
                  My Organization
                </option>

                <option value="league">
                  Entire League
                </option>
              </select>

              {tab === "Batting" ? (
                <select
                  className="gm-game-input"
                  value={minimumPA}
                  onChange={event =>
                    setMinimumPA(
                      Number(event.target.value)
                    )
                  }
                >
                  {[0, 50, 100, 200, 300].map(value => (
                    <option key={value} value={value}>
                      Min. {value} PA
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  className="gm-game-input"
                  value={minimumIP}
                  onChange={event =>
                    setMinimumIP(
                      Number(event.target.value)
                    )
                  }
                >
                  {[0, 10, 30, 60, 100].map(value => (
                    <option key={value} value={value}>
                      Min. {value} IP
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {message && (
          <p role="status" className="gm-minors-message">
            {message}
          </p>
        )}

        {tab === "Roster" && (
          <>
            {!manualManagement && (
              <p className="gm-minors-warning">
                Roster management is delegated to the AI.
              </p>
            )}

            {table(
              [
                "Player",
                "POS",
                "Age",
                "Development",
                "Roster Status",
                "Affiliate Assignment",
                "Profile",
              ],
              roster.map(assignment => {
                const player =
                  players.get(assignment.playerId);

                return [
                  <button
                    key="player"
                    className="gm-minors-player-link"
                    onClick={() =>
                      openCareer(assignment.playerId)
                    }
                  >
                    {playerName(assignment.playerId)}
                  </button>,

                  player?.position ?? "—",
                  player?.age ?? "—",
                  player?.prospectDevelopmentScore ?? "—",
                  player?.rosterStatus ?? "—",

                  <select
                    key="movement"
                    className="gm-game-input"
                    value={assignment.level}
                    disabled={
                      busy ||
                      !manualManagement ||
                      player?.rosterStatus === "injured"
                    }
                    onChange={event =>
                      void movePlayer(
                        assignment.playerId,
                        event.target.value as GMMinorLeagueLevel
                      )
                    }
                  >
                    {GM_MINOR_LEAGUE_LEVELS.map(item => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>,

                  <Link
                    key="profile"
                    href={
                      "/play-gm/franchise/" + params.id +
                      "/players/" + assignment.playerId
                    }
                    className="gm-minors-player-link"
                  >
                    View Profile
                  </Link>,
                ];
              })
            )}
          </>
        )}

        {tab === "Batting" &&
          table(
            [
              "Player", "ORG", "G", "PA", "AB",
              "H", "HR", "RBI", "SB",
              "AVG", "OBP", "SLG", "OPS",
            ],
            batting.map(record => [
              <button
                key="player"
                className="gm-minors-player-link"
                onClick={() => openCareer(record.playerId)}
              >
                {playerName(record.playerId)}
              </button>,

              teamName(record.organizationId),
              record.statistics.games,
              record.statistics.plateAppearances,
              record.statistics.atBats,
              record.statistics.hits,
              record.statistics.homeRuns,
              record.statistics.runsBattedIn,
              record.statistics.stolenBases,
              format(record.avg),
              format(record.obp),
              format(record.slg),
              format(record.ops),
            ])
          )
        }

        {tab === "Pitching" &&
          table(
            [
              "Player", "ORG", "G", "GS", "IP",
              "ERA", "WHIP", "SO", "BB", "HR",
              "K/9", "BB/9",
            ],
            pitching.map(record => [
              <button
                key="player"
                className="gm-minors-player-link"
                onClick={() => openCareer(record.playerId)}
              >
                {playerName(record.playerId)}
              </button>,

              teamName(record.organizationId),
              record.statistics.games,
              record.statistics.gamesStarted,
              record.inningsPitched,
              format(record.era, 2),
              format(record.whip, 2),
              record.statistics.strikeouts,
              record.statistics.walksAllowed,
              record.statistics.homeRunsAllowed,
              format(record.strikeoutsPerNine, 2),
              format(record.walksPerNine, 2),
            ])
          )
        }

        {tab === "Standings" &&
          table(
            [
              "Rank", "Organization", "W", "L",
              "PCT", "GB", "RS", "RA", "DIFF",
            ],
            standings.map(record => [
              record.rank,
              teamName(record.organizationId),
              record.wins,
              record.losses,
              format(record.winningPercentage),
              record.gamesBehind,
              record.runsScored,
              record.runsAllowed,
              record.runDifferential,
            ])
          )
        }

        {tab === "Recommendations" &&
          table(
            [
              "Player", "Ability", "Performance",
              "Recommendation", "Destination",
              "Confidence", "Reason", "Action",
            ],
            recommendations.map(record => [
              playerName(record.playerId),
              format(record.currentAbility, 1),
              format(record.performanceScore, 1),
              record.recommendation,
              record.recommendedLevel,
              record.confidence,
              record.reasons.join(" "),

              record.recommendedLevel !== "MLB" &&
              record.recommendedLevel !== record.currentLevel
                ? (
                  <button
                    key="apply"
                    disabled={busy || !manualManagement}
                    className={button + " gm-button-primary"}
                    onClick={() =>
                      void movePlayer(
                        record.playerId,
                        record.recommendedLevel as GMMinorLeagueLevel
                      )
                    }
                  >
                    Apply
                  </button>
                )
                : "—",
            ])
          )
        }

        {tab === "Career" && (
          <div className="space-y-5">
            <select
              className="gm-game-input w-full"
              value={selectedPlayer ?? ""}
              onChange={event =>
                setSelectedPlayer(
                  event.target.value
                    ? Number(event.target.value)
                    : null
                )
              }
            >
              <option value="">Select a player</option>

              {universe.players
                .filter(
                  player =>
                    player.organizationId === save.teamId ||
                    player.id === selectedPlayer
                )
                .sort(
                  (a, b) => a.name.localeCompare(b.name)
                )
                .map(player => (
                  <option key={player.id} value={player.id}>
                    {player.name}
                  </option>
                ))}
            </select>

            {careerTotals && (
              <>
                <h3 className="text-lg font-bold">
                  {playerName(careerTotals.playerId)}
                </h3>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["Seasons", careerTotals.seasons.length],
                    ["Career PA", careerTotals.batting?.plateAppearances ?? 0],
                    ["Career HR", careerTotals.batting?.homeRuns ?? 0],
                    ["Career OPS", format(careerTotals.battingRates?.ops)],
                    ["Career IP", careerTotals.pitchingRates?.inningsPitched ?? "—"],
                    ["Career ERA", format(careerTotals.pitchingRates?.era, 2)],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="gm-minors-career-stat"
                    >
                      <div className="text-sm text-slate-400">
                        {label}
                      </div>

                      <div className="mt-1 text-xl font-bold">
                        {value}
                      </div>
                    </div>
                  ))}
                </div>

                {table(
                  [
                    "Season", "ORG", "Level",
                    "PA", "H", "HR",
                    "Pitching Outs", "SO", "ER",
                  ],
                  career.map(record => [
                    record.season,
                    teamName(record.organizationId),
                    record.level,
                    record.batting?.plateAppearances ?? "—",
                    record.batting?.hits ?? "—",
                    record.batting?.homeRuns ?? "—",
                    record.pitching?.outsRecorded ?? "—",
                    record.pitching?.strikeouts ?? "—",
                    record.pitching?.earnedRuns ?? "—",
                  ])
                )}
              </>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Statistics and standings are generated by the
        Play GM minor league simulation model.
        Historical real-world statistics are not included.
      </p>
    </main>
  );
}
