"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import { getFranchise } from "@/lib/play-gm/franchiseStorage";

import {
  rankSimulatedStandings,
} from "@/lib/play-gm/accumulateSimulatedStandings";

import {
  calculateSeasonBattingRates,
  calculateSeasonPitchingRates,
} from "@/lib/play-gm/accumulateSeasonStatistics";

import type {
  GMGameType,
} from "@/lib/play-gm/gameSimulationTypes";

type Tab =
  | "schedule"
  | "standings"
  | "batting"
  | "pitching";

type SavedFranchise = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

const tabs: { id: Tab; label: string }[] = [
  { id: "schedule", label: "Schedule & Results" },
  { id: "standings", label: "Standings" },
  { id: "batting", label: "Batting Statistics" },
  { id: "pitching", label: "Pitching Statistics" },
];

function rate(value: number | null, digits = 3) {
  return value === null
    ? "—"
    : value.toFixed(digits);
}

export default function SeasonCenterPage() {
  const params = useParams();
  const id = String(params.id);

  const [franchise, setFranchise] =
    useState<SavedFranchise | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("schedule");

  const [phase, setPhase] =
    useState<GMGameType>("regular-season");

  const [teamFilter, setTeamFilter] =
    useState("franchise");

  const [gameFilter, setGameFilter] =
    useState("all");

  const [search, setSearch] = useState("");
  const [pageNumber, setPageNumber] = useState(1);

  useEffect(() => {
    let active = true;

    getFranchise(id)
      .then(saved => {
        if (active) setFranchise(saved ?? null);
      })
      .catch(err => {
        if (active) setError(String(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    setPageNumber(1);
  }, [tab, phase, teamFilter, gameFilter, search]);

  if (loading) {
    return (
      <main className="p-8 text-slate-400">
        Loading Season Center...
      </main>
    );
  }

  if (!franchise?.universe || error) {
    return (
      <main className="p-8 text-red-400">
        {error || "Franchise not found."}
      </main>
    );
  }

  const universe = franchise.universe;
  const simulation = universe.gameSimulation;

  const teams = new Map(
    universe.teams.map(team => [team.id, team])
  );

  const players = new Map(
    universe.players.map(player => [player.id, player])
  );

  const selectedTeamId =
    teamFilter === "all"
      ? null
      : teamFilter === "franchise"
        ? franchise.teamId
        : Number(teamFilter);

  function teamName(teamId: number) {
    return teams.get(teamId)?.abbreviation ??
      String(teamId);
  }

  function playerName(playerId: number) {
    return players.get(playerId)?.name ??
      "Player " + playerId;
  }

  function matchesTeam(teamId: number) {
    return selectedTeamId === null ||
      teamId === selectedTeamId;
  }

  function matchesPlayer(playerId: number) {
    return playerName(playerId)
      .toLowerCase()
      .includes(search.toLowerCase());
  }

  const games = simulation?.games ?? [];

  const completed = games.filter(
    game => game.status === "completed"
  );

  const teamGames = games.filter(game =>
    game.homeTeamId === franchise.teamId ||
    game.awayTeamId === franchise.teamId
  );

  const nextGame = teamGames.find(
    game => game.status === "scheduled" &&
      game.date >= universe.currentDate
  );

  const standings = simulation?.simulatedStandings
    ? rankSimulatedStandings(
        simulation.simulatedStandings
      )
    : [];

  const record = standings.find(
    row => row.teamId === franchise.teamId
  );

  const schedule = games.filter(game =>
    game.gameType === phase &&
    (
      matchesTeam(game.homeTeamId) ||
      matchesTeam(game.awayTeamId)
    ) &&
    (
      gameFilter === "all" ||
      game.status === gameFilter
    )
  );

  const batting = (
    simulation?.seasonStatistics?.batting[phase] ?? []
  )
    .filter(row =>
      matchesTeam(row.teamId) &&
      matchesPlayer(row.playerId)
    )
    .map(row => ({
      ...row,
      rates: calculateSeasonBattingRates(row),
    }))
    .sort((a, b) =>
      b.plateAppearances - a.plateAppearances
    );

  const pitching = (
    simulation?.seasonStatistics?.pitching[phase] ?? []
  )
    .filter(row =>
      matchesTeam(row.teamId) &&
      matchesPlayer(row.playerId)
    )
    .map(row => ({
      ...row,
      rates: calculateSeasonPitchingRates(row),
    }))
    .sort((a, b) =>
      b.outsRecorded - a.outsRecorded
    );

  const totalRows =
    tab === "schedule" ? schedule.length :
    tab === "batting" ? batting.length :
    tab === "pitching" ? pitching.length :
    standings.length;

  const pageSize = 50;

  const pageCount = Math.max(
    1,
    Math.ceil(totalRows / pageSize)
  );

  const currentPage = Math.min(
    pageNumber, pageCount
  );

  function paginate<T>(rows: T[]) {
    const start = (currentPage - 1) * pageSize;

    return rows.slice(start, start + pageSize);
  }

  const tableClass =
    "gm-table w-full whitespace-nowrap text-sm text-left";

  const headerClass =
    "gm-season-table-header";

  const rowClass =
    "gm-season-table-row";

  const cellClass = "px-4 py-3";

  const controlClass =
    "gm-season-control";

  return (
    <main className="gm-content gm-season-workspace space-y-6">

      <Link
        href={"/play-gm/franchise/" + id}
        className="gm-button"
      >
        ← Franchise Dashboard
      </Link>

      <div>
        <p className="gm-eyebrow">
          DiamondIQ Play GM
        </p>

        <h1 className="gm-heading mt-2">
          Season Center
        </h1>

        <p className="mt-2 text-slate-400">
          {franchise.teamName} · {universe.season} Season
          {" · "}{universe.currentDate}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: "Regular Season Record",
            value: record
              ? record.wins + "-" + record.losses
              : "0-0",
          },
          {
            label: "League Games Completed",
            value: completed.length,
          },
          {
            label: "Run Differential",
            value: record?.runDifferential ?? 0,
          },
          {
            label: "Next Game",
            value: nextGame?.date ?? "—",
          },
        ].map(item => (
          <div
            key={item.label}
            className="gm-panel gm-season-metric p-5"
          >
            <p className="text-xs text-slate-400">
              {item.label}
            </p>
            <p className="mt-2 text-2xl font-bold">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {!simulation && (
        <div className="gm-panel p-5 text-sm text-slate-300">
          The season schedule has not been initialized.
          Advance the franchise calendar to initialize
          the schedule.
        </div>
      )}

      <div className="gm-season-tabs flex flex-wrap gap-2">
        {tabs.map(item => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={
              "gm-season-tab " +
              (tab === item.id ? "is-active" : "")
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab !== "standings" && (
        <div className="flex flex-wrap gap-3">

          <select
            className={controlClass}
            value={phase}
            onChange={event =>
              setPhase(event.target.value as GMGameType)
            }
          >
            <option value="spring-training">
              Spring Training
            </option>
            <option value="regular-season">
              Regular Season
            </option>
            <option value="postseason">
              Postseason
            </option>
          </select>

          <select
            className={controlClass}
            value={teamFilter}
            onChange={event =>
              setTeamFilter(event.target.value)
            }
          >
            <option value="franchise">
              My Franchise
            </option>
            <option value="all">All MLB Teams</option>

            {[...universe.teams]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map(team => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
          </select>

          {tab === "schedule" ? (
            <select
              className={controlClass}
              value={gameFilter}
              onChange={event =>
                setGameFilter(event.target.value)
              }
            >
              <option value="all">All Games</option>
              <option value="scheduled">Upcoming</option>
              <option value="completed">Completed</option>
            </select>
          ) : (
            <input
              className={controlClass}
              value={search}
              placeholder="Search players..."
              onChange={event =>
                setSearch(event.target.value)
              }
            />
          )}
        </div>
      )}

      <div className="gm-panel gm-season-table-wrap overflow-x-auto">

        {tab === "schedule" && (
          <table className={tableClass}>
            <thead className={headerClass}>
              <tr>
                {["Date", "Away", "Home", "Score", "Status"]
                  .map(label => (
                    <th key={label} className={cellClass}>
                      {label}
                    </th>
                  ))}
              </tr>
            </thead>

            <tbody>
              {paginate(schedule).map(game => (
                <tr key={game.id} className={rowClass}>
                  <td className={cellClass}>{game.date}</td>
                  <td className={cellClass}>
                    <span className="gm-season-team">
                      <img
                        src={`https://www.mlbstatic.com/team-logos/${game.awayTeamId}.svg`}
                        alt=""
                        loading="lazy"
                        onError={event => {
                          event.currentTarget.style.visibility = "hidden";
                        }}
                      />
                      {teamName(game.awayTeamId)}
                    </span>
                  </td>
                  <td className={cellClass}>
                    <span className="gm-season-team">
                      <img
                        src={`https://www.mlbstatic.com/team-logos/${game.homeTeamId}.svg`}
                        alt=""
                        loading="lazy"
                        onError={event => {
                          event.currentTarget.style.visibility = "hidden";
                        }}
                      />
                      {teamName(game.homeTeamId)}
                    </span>
                  </td>
                  <td className={cellClass}>
                    <span className="gm-season-score">
                      {game.result
                        ? game.result.awayRuns +
                          " - " + game.result.homeRuns
                        : "—"}
                    </span>
                  </td>
                  <td className={cellClass}>
                    <span className={
                      "gm-season-status " +
                      (game.status === "completed" ? "is-final" : "")
                    }>
                      {game.status === "completed"
                        ? "Final"
                        : game.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "standings" && (
          <table className={tableClass}>
            <thead className={headerClass}>
              <tr>
                {[
                  "Rank", "Team", "W", "L", "PCT",
                  "GB", "RS", "RA", "DIFF", "STRK",
                ].map(label => (
                  <th key={label} className={cellClass}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {standings.map((row, index) => (
                <tr
                  key={row.teamId}
                  className={
                    rowClass +
                    (row.teamId === franchise.teamId
                      ? " gm-season-own-team"
                      : "")
                  }
                >
                  {[
                    index + 1,
                    teams.get(row.teamId)?.name ??
                      row.teamId,
                    row.wins,
                    row.losses,
                    rate(row.winningPercentage),
                    row.gamesBehind,
                    row.runsScored,
                    row.runsAllowed,
                    row.runDifferential,
                    row.streakLabel,
                  ].map((value, i) => (
                    <td key={i} className={cellClass}>
                      {i === 1 ? (
                        <span className="gm-season-team">
                          <img
                            src={`https://www.mlbstatic.com/team-logos/${row.teamId}.svg`}
                            alt=""
                            loading="lazy"
                            onError={event => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          {value ?? "—"}
                        </span>
                      ) : value ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "batting" && (
          <table className={tableClass}>
            <thead className={headerClass}>
              <tr>
                {[
                  "Player", "Team", "G", "PA", "AB",
                  "H", "HR", "RBI", "BB", "SO",
                  "AVG", "OBP", "SLG", "OPS",
                ].map(label => (
                  <th key={label} className={cellClass}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {paginate(batting).map(row => (
                <tr
                  key={row.teamId + "-" + row.playerId}
                  className={rowClass}
                >
                  {[
                    playerName(row.playerId),
                    teamName(row.teamId),
                    row.games,
                    row.plateAppearances,
                    row.atBats,
                    row.hits,
                    row.homeRuns,
                    row.runsBattedIn,
                    row.walks,
                    row.strikeouts,
                    rate(row.rates.average),
                    rate(row.rates.onBasePercentage),
                    rate(row.rates.slugging),
                    rate(row.rates.ops),
                  ].map((value, i) => (
                    <td key={i} className={cellClass}>
                      {i === 0 ? (
                        <Link
                          href={"/play-gm/franchise/" + id +
                            "/players/" + row.playerId}
                          className="gm-season-player"
                        >
                          <img
                            src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${row.playerId}/headshot/67/current`}
                            alt=""
                            loading="lazy"
                            onError={event => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          {value}
                        </Link>
                      ) : value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "pitching" && (
          <table className={tableClass}>
            <thead className={headerClass}>
              <tr>
                {[
                  "Player", "Team", "G", "IP", "BF",
                  "H", "R", "HR", "BB", "SO",
                  "WHIP", "RA/9", "K/9", "BB/9",
                ].map(label => (
                  <th key={label} className={cellClass}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {paginate(pitching).map(row => (
                <tr
                  key={row.teamId + "-" + row.playerId}
                  className={rowClass}
                >
                  {[
                    playerName(row.playerId),
                    teamName(row.teamId),
                    row.games,
                    row.rates.inningsPitched,
                    row.battersFaced,
                    row.hitsAllowed,
                    row.runsAllowed,
                    row.homeRunsAllowed,
                    row.walksAllowed,
                    row.strikeouts,
                    rate(row.rates.whip, 2),
                    rate(row.rates.runsAllowedPerNine, 2),
                    rate(row.rates.strikeoutsPerNine, 2),
                    rate(row.rates.walksPerNine, 2),
                  ].map((value, i) => (
                    <td key={i} className={cellClass}>
                      {i === 0 ? (
                        <Link
                          href={"/play-gm/franchise/" + id +
                            "/players/" + row.playerId}
                          className="gm-season-player"
                        >
                          <img
                            src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${row.playerId}/headshot/67/current`}
                            alt=""
                            loading="lazy"
                            onError={event => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          {value}
                        </Link>
                      ) : value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {totalRows === 0 && (
          <p className="p-8 text-center text-sm text-slate-400">
            No results available for this selection.
          </p>
        )}
      </div>

      {pageCount > 1 && tab !== "standings" && (
        <div className="flex items-center justify-between">
          <button
            className={controlClass}
            disabled={currentPage === 1}
            onClick={() =>
              setPageNumber(currentPage - 1)
            }
          >
            Previous
          </button>

          <span className="text-sm text-slate-400">
            Page {currentPage} of {pageCount}
            {" · "}{totalRows} results
          </span>

          <button
            className={controlClass}
            disabled={currentPage === pageCount}
            onClick={() =>
              setPageNumber(currentPage + 1)
            }
          >
            Next
          </button>
        </div>
      )}

      <p className="text-xs text-slate-500">
        All displayed results are generated by the
        DiamondIQ franchise simulation.
        Pitching RA/9 includes all runs allowed.
        Standings are ranked league-wide using
        provisional simulation tiebreakers.
      </p>
    </main>
  );
}
