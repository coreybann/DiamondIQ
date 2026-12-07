"use client";

import Link from "next/link";

import {
  useEffect,
  useState,
} from "react";

import { useParams } from "next/navigation";

import {
  getFranchise,
} from "@/lib/play-gm/franchiseStorage";

import {
  calculatePostseasonStatistics,
} from "@/lib/play-gm/calculatePostseasonStatistics";

import type {
  GMPostseasonRound,
} from "@/lib/play-gm/postseasonTypes";

type Franchise = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

const tabs = [
  ["bracket", "Playoff Bracket"],
  ["teams", "Qualified Teams"],
  ["schedule", "Postseason Schedule"],
  ["statistics", "Team Statistics"],
] as const;

type Tab = typeof tabs[number][0];

const rounds: {
  id: GMPostseasonRound;
  label: string;
}[] = [
  { id: "wild-card", label: "Wild Card Series" },
  { id: "division-series", label: "Division Series" },
  { id: "championship-series", label: "Championship Series" },
  { id: "world-series", label: "World Series" },
];

const panel =
  "gm-panel p-5";

const cell =
  "whitespace-nowrap px-4 py-3 text-sm";

export default function PostseasonCenter() {
  const params = useParams<{ id: string }>();

  const [franchise, setFranchise] =
    useState<Franchise | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [tab, setTab] =
    useState<Tab>("bracket");

  const [roundFilter, setRoundFilter] =
    useState("all");

  const [teamFilter, setTeamFilter] =
    useState("all");

  const [statusFilter, setStatusFilter] =
    useState("all");

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);

    getFranchise(params.id)
      .then(result => {
        if (!active) return;

        setFranchise(result ?? null);

        if (!result) {
          setError("Franchise not found.");
        }
      })
      .catch(reason => {
        if (!active) return;

        setError(
          reason instanceof Error
            ? reason.message
            : "Unable to load franchise."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params.id]);

  const universe = franchise?.universe;
  const postseason = universe?.postseason;

  function teamName(id: number | null) {
    if (id === null) return "TBD";

    return universe?.teams.find(
      team => team.id === id
    )?.name ?? `Team ${id}`;
  }

  function teamAbbreviation(id: number) {
    return universe?.teams.find(
      team => team.id === id
    )?.abbreviation ?? String(id);
  }

  function roundName(round: GMPostseasonRound | null) {
    return rounds.find(
      item => item.id === round
    )?.label ?? "Not started";
  }

  const humanQualifier =
    postseason?.qualifiers.find(
      team => team.teamId === franchise?.teamId
    );

  const franchiseStatus =
    postseason?.worldSeriesChampionTeamId === franchise?.teamId &&
    franchise
      ? "World Series Champion"
      : humanQualifier?.eliminated
        ? `Eliminated: ${roundName(humanQualifier.eliminatedRound)}`
        : humanQualifier
          ? `Qualified — ${humanQualifier.league} Seed ${humanQualifier.seed}`
          : postseason?.qualifiers.length
            ? "Did not qualify"
            : "Awaiting qualification";

  let statistics: ReturnType<
    typeof calculatePostseasonStatistics
  > = [];

  let statisticsError: string | null = null;

  if (universe && postseason) {
    try {
      statistics =
        calculatePostseasonStatistics(universe);
    } catch (reason) {
      statisticsError =
        reason instanceof Error
          ? reason.message
          : "Unable to calculate postseason statistics.";
    }
  }

  const schedule =
    universe?.gameSimulation?.games
      .filter(game => {
        if (game.gameType !== "postseason") {
          return false;
        }

        if (
          teamFilter !== "all" &&
          game.homeTeamId !== Number(teamFilter) &&
          game.awayTeamId !== Number(teamFilter)
        ) {
          return false;
        }

        if (
          statusFilter !== "all" &&
          game.status !== statusFilter
        ) {
          return false;
        }

        if (roundFilter !== "all") {
          const series = postseason?.series.find(
            item => item.gameIds.includes(game.id)
          );

          if (series?.round !== roundFilter) {
            return false;
          }
        }

        return true;
      })
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.id.localeCompare(b.id)
      ) ?? [];

  return (
    <main className="gm-content gm-postseason-workspace">
      <Link
        href={`/play-gm/franchise/${params.id}`}
        className="gm-button"
      >
        ← Franchise Headquarters
      </Link>

      <div className="mt-6">
        <p className="gm-eyebrow">
          DiamondIQ Play GM
        </p>

        <h1 className="gm-heading mt-2">
          Postseason Center
        </h1>

        <p className="mt-2 text-slate-400">
          Follow the road to the World Series.
        </p>
      </div>

      {loading ? (
        <div className={`${panel} mt-8`}>
          Loading postseason...
        </div>
      ) : error ? (
        <div className={`${panel} mt-8 text-red-300`}>
          {error}
        </div>
      ) : !postseason || !postseason.qualifiers.length ? (
        <div className={`${panel} mt-8`}>
          <h2 className="text-xl font-bold">
            Postseason has not started
          </h2>

          <p className="mt-3 text-slate-400">
            Playoff qualification and scheduling will begin
            automatically when the regular season is complete.
          </p>

          <p className="mt-4 text-sm text-slate-300">
            Season: {universe?.season ?? franchise?.currentSeason}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Season", String(postseason.season)],
              [
                "Current Round",
                postseason.status === "completed"
                  ? "Postseason Complete"
                  : roundName(postseason.currentRound),
              ],
              ["Your Franchise", franchiseStatus],
              [
                "Teams Remaining",
                String(
                  postseason.qualifiers.filter(
                    team => !team.eliminated
                  ).length
                ),
              ],
            ].map(([label, value]) => (
              <div key={label} className={panel}>
                <p className="text-xs font-semibold uppercase text-slate-400">
                  {label}
                </p>

                <p className="mt-2 text-lg font-bold">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              [
                "American League Champion",
                postseason.americanLeagueChampionTeamId,
              ],
              [
                "National League Champion",
                postseason.nationalLeagueChampionTeamId,
              ],
              [
                "World Series Champion",
                postseason.worldSeriesChampionTeamId,
              ],
            ].map(([label, id]) => (
              <div
                key={String(label)}
                className={panel}
              >
                <p className="text-sm text-slate-400">
                  {label}
                </p>

                <p className="gm-season-champion mt-3">
                  {typeof id === "number" && (
                    <img
                      src={`https://www.mlbstatic.com/team-logos/${id}.svg`}
                      alt=""
                      onError={event => {
                        event.currentTarget.style.visibility = "hidden";
                      }}
                    />
                  )}
                  {teamName(id as number | null)}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={"gm-season-tab " +
                  (tab === id ? "is-active" : "")}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "bracket" && (
            <div className="gm-playoff-bracket mt-6">
              {rounds.map(round => {
                const series = postseason.series.filter(
                  item => item.round === round.id
                );

                return (
                  <section
                    key={round.id}
                    className={panel + " gm-playoff-round"}
                  >
                    <h2 className="gm-section-heading">
                      {round.label}
                    </h2>

                    <div className="mt-4 space-y-4">
                      {series.length === 0 && (
                        <p className="text-sm text-slate-500">
                          Matchups TBD
                        </p>
                      )}

                      {series.map(item => (
                        <div
                          key={item.id}
                          className={
                            "gm-playoff-series " +
                            (item.status === "completed" ? "is-completed" : "")
                          }
                        >
                          <div className="flex justify-between text-xs text-slate-400">
                            <span>{item.league ?? "MLB"}</span>
                            <span>Best of {item.bestOf}</span>
                          </div>

                          {[
                            {
                              id: item.higherSeedTeamId,
                              wins: item.higherSeedWins,
                            },
                            {
                              id: item.lowerSeedTeamId,
                              wins: item.lowerSeedWins,
                            },
                          ].map(team => (
                            <div
                              key={team.id}
                              className={`mt-3 flex items-center justify-between gap-2 text-sm ${
                                item.winnerTeamId === team.id
                                  ? "font-bold text-green-400"
                                  : item.loserTeamId === team.id
                                    ? "text-slate-500"
                                    : "text-white"
                              }`}
                            >
                              <span className="gm-season-team">
                                {team.id !== null && (
                                  <img
                                    src={`https://www.mlbstatic.com/team-logos/${team.id}.svg`}
                                    alt=""
                                    onError={event => {
                                      event.currentTarget.style.visibility = "hidden";
                                    }}
                                  />
                                )}
                                {teamName(team.id)}
                              </span>

                              <span className="gm-playoff-wins">
                                {team.wins}
                              </span>
                            </div>
                          ))}

                          <div className="gm-playoff-series-progress mt-3">
                            {[
                              item.higherSeedWins,
                              item.lowerSeedWins
                            ].map((wins, index) => (
                              <div key={index} className="gm-playoff-progress-row">
                                {Array.from({
                                  length: Math.floor(item.bestOf / 2) + 1
                                }, (_, gameIndex) => (
                                  <span
                                    key={gameIndex}
                                    className={gameIndex < wins ? "is-won" : ""}
                                  />
                                ))}
                              </div>
                            ))}
                          </div>

                          <p className="mt-3 border-t border-slate-700 pt-2 text-xs text-slate-400">
                            {item.status === "completed"
                              ? `${teamAbbreviation(item.winnerTeamId!)} wins series`
                              : item.startDate ?? "Schedule TBD"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {tab === "teams" && (
            <div className="mt-6 grid gap-5 lg:grid-cols-2">
              {(["AL", "NL"] as const).map(league => (
                <section key={league} className={panel}>
                  <h2 className="text-lg font-bold">
                    {league === "AL"
                      ? "American League"
                      : "National League"}
                  </h2>

                  <div className="mt-4 space-y-3">
                    {postseason.qualifiers
                      .filter(team => team.league === league)
                      .sort((a, b) => a.seed - b.seed)
                      .map(team => (
                        <div
                          key={team.teamId}
                          className={`rounded-lg border p-4 ${
                            team.teamId === franchise?.teamId
                              ? "gm-season-own-team"
                              : "border-slate-700"
                          }`}
                        >
                          <div className="flex justify-between gap-3">
                            <span className="gm-season-team font-semibold">
                              <span>{team.seed}.</span>
                              <img
                                src={`https://www.mlbstatic.com/team-logos/${team.teamId}.svg`}
                                alt=""
                                onError={event => {
                                  event.currentTarget.style.visibility = "hidden";
                                }}
                              />
                              {teamName(team.teamId)}
                            </span>

                            <span className="text-sm text-slate-300">
                              {team.regularSeasonWins}-{team.regularSeasonLosses}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs">
                            <span className="text-slate-400">
                              {team.qualification === "division-winner"
                                ? "Division Winner"
                                : "Wild Card"}
                            </span>

                            <span className={
                              team.eliminated
                                ? "text-red-400"
                                : "text-green-400"
                            }>
                              {team.eliminated
                                ? `Eliminated — ${roundName(team.eliminatedRound)}`
                                : postseason.worldSeriesChampionTeamId === team.teamId
                                  ? "World Series Champion"
                                  : "Active"}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {tab === "schedule" && (
            <section className={`${panel} mt-6`}>
              <div className="flex flex-wrap gap-3">
                <select
                  aria-label="Filter by playoff round"
                  value={roundFilter}
                  onChange={event => setRoundFilter(event.target.value)}
                  className="gm-season-control"
                >
                  <option value="all">All Rounds</option>

                  {rounds.map(round => (
                    <option key={round.id} value={round.id}>
                      {round.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by team"
                  value={teamFilter}
                  onChange={event => setTeamFilter(event.target.value)}
                  className="gm-season-control"
                >
                  <option value="all">All Teams</option>

                  {postseason.qualifiers.map(team => (
                    <option key={team.teamId} value={team.teamId}>
                      {teamName(team.teamId)}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by game status"
                  value={statusFilter}
                  onChange={event => setStatusFilter(event.target.value)}
                  className="gm-season-control"
                >
                  <option value="all">All Statuses</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <p className="mt-4 text-sm text-slate-400">
                {schedule.length} games
              </p>

              <div className="mt-4 overflow-x-auto">
                <table className="gm-table w-full text-left">
                  <thead className="gm-season-table-header">
                    <tr>
                      {["Date", "Round", "Game", "Away", "Home", "Score", "Status"].map(label => (
                        <th key={label} className={cell}>
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {schedule.map(game => (
                      <tr
                        key={game.id}
                        className="border-b border-slate-800"
                      >
                        <td className={cell}>{game.date}</td>

                        <td className={cell}>
                          {roundName(
                            postseason.series.find(
                              item => item.gameIds.includes(game.id)
                            )?.round ?? null
                          )}
                        </td>

                        <td className={cell}>{game.gameNumber}</td>

                        <td className={cell}>
                          {teamAbbreviation(game.awayTeamId)}
                        </td>

                        <td className={cell}>
                          {teamAbbreviation(game.homeTeamId)}
                        </td>

                        <td className={cell}>
                          {game.result
                            ? `${game.result.awayRuns} - ${game.result.homeRuns}`
                            : "—"}
                        </td>

                        <td className={`${cell} capitalize`}>
                          {game.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {!schedule.length && (
                  <p className="py-8 text-center text-slate-400">
                    No games match the selected filters.
                  </p>
                )}
              </div>
            </section>
          )}

          {tab === "statistics" && (
            <section className={`${panel} mt-6`}>
              <h2 className="text-lg font-bold">
                Postseason Team Statistics
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Playoff results only. Regular-season statistics
                are excluded.
              </p>

              {statisticsError ? (
                <p className="mt-4 text-red-300">
                  {statisticsError}
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="gm-table w-full text-left">
                    <thead className="gm-season-table-header">
                      <tr>
                        {[
                          "Finish", "Team", "Seed", "GP",
                          "W", "L", "PCT", "RS", "RA",
                          "RD", "Home", "Away", "Series",
                        ].map(label => (
                          <th key={label} className={cell}>
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {statistics.map(team => (
                        <tr
                          key={team.teamId}
                          className={`border-b border-slate-800 ${
                            team.teamId === franchise?.teamId
                              ? "gm-season-own-team"
                              : ""
                          }`}
                        >
                          {[
                            team.postseasonFinish ?? "—",
                            teamAbbreviation(team.teamId),
                            `${team.league} ${team.seed}`,
                            team.gamesPlayed,
                            team.wins,
                            team.losses,
                            team.winningPercentage === null
                              ? "—"
                              : team.winningPercentage.toFixed(3),
                            team.runsScored,
                            team.runsAllowed,
                            team.runDifferential > 0
                              ? `+${team.runDifferential}`
                              : team.runDifferential,
                            `${team.homeWins}-${team.homeLosses}`,
                            `${team.awayWins}-${team.awayLosses}`,
                            `${team.seriesWins}-${team.seriesLosses}`,
                          ].map((value, index) => (
                            <td key={index} className={cell}>
                              {value}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
