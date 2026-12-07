"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  getFranchise,
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

type HistoryTab =
  | "overview"
  | "standings"
  | "championships"
  | "rosters";

const tabs: {
  id: HistoryTab;
  label: string;
}[] = [
  { id: "overview", label: "Season History" },
  { id: "standings", label: "Historical Standings" },
  { id: "championships", label: "Championships" },
  { id: "rosters", label: "Archived Rosters" },
];

export default function FranchiseHistoryPage() {
  const params = useParams<{ id: string }>();
  const [franchise, setFranchise] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] =
    useState<HistoryTab>("overview");

  const [selectedSeason, setSelectedSeason] =
    useState<number | null>(null);

  const [selectedTeam, setSelectedTeam] =
    useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    getFranchise(params.id)
      .then(save => {
        if (cancelled) return;

        if (!save) {
          setError("Franchise save not found.");
          return;
        }

        setFranchise(save);
        setSelectedTeam(save.teamId);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load franchise history.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const universe = franchise?.universe;

  const archives = [
    ...(universe?.seasonHistory?.archives ?? []),
  ].sort((a, b) => b.season - a.season);

  const archive =
    archives.find(
      entry => entry.season === selectedSeason
    ) ?? archives[0];

  const teamName = (teamId: number) =>
    universe?.teams.find(
      team => team.id === teamId
    )?.name ?? `Organization ${teamId}`;

  const humanRecords = archives.flatMap(entry => {
    const record = entry.standings.teams.find(
      team => team.teamId === franchise?.teamId
    );

    return record ? [record] : [];
  });

  const wins = humanRecords.reduce(
    (sum, record) => sum + record.wins,
    0
  );

  const losses = humanRecords.reduce(
    (sum, record) => sum + record.losses,
    0
  );

  const championships = archives.filter(
    entry =>
      entry.worldSeriesChampionTeamId === franchise?.teamId
  ).length;

  const appearances = archives.filter(
    entry => entry.postseasonStatistics.some(
      team => team.teamId === franchise?.teamId
    )
  ).length;

  const rosterTeamId =
    selectedTeam ?? franchise?.teamId;

  const archivedRoster = archive?.teamRosters.find(
    team => team.teamId === rosterTeamId
  );

  const rosterPlayers = archive?.players
    .filter(player =>
      archivedRoster?.playerIds.includes(player.id)
    )
    .sort((a, b) => a.name.localeCompare(b.name)) ?? [];

  const standings = [
    ...(archive?.standings.teams ?? []),
  ].sort((a, b) =>
    b.wins - a.wins ||
    (b.runsScored - b.runsAllowed) -
      (a.runsScored - a.runsAllowed) ||
    a.teamId - b.teamId
  );

  const panel =
    "gm-panel p-6";

  return (
    <main className="gm-content gm-admin-workspace">
      <Link
        href={`/play-gm/franchise/${params.id}`}
        className="gm-button"
      >
        Back to Front Office
      </Link>

      <h1 className="gm-heading mt-5">
        Franchise History
      </h1>

      <p className="mt-2 text-slate-400">
        {franchise?.teamName ?? "Play GM"} — Historical records
      </p>

      {loading ? (
        <p className="mt-8 text-slate-400">
          Loading franchise history...
        </p>
      ) : error ? (
        <p className="mt-8 text-red-400">{error}</p>
      ) : archives.length === 0 ? (
        <section className={`mt-8 ${panel}`}>
          <h2 className="text-xl font-bold">
            No completed seasons yet
          </h2>
          <p className="mt-3 text-slate-300">
            Historical records will appear after your first
            championship season is completed and archived.
          </p>
        </section>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ["Completed Seasons", archives.length],
              ["All-Time Record", `${wins}-${losses}`],
              ["Playoff Appearances", appearances],
              ["World Series Titles", championships],
            ].map(([label, value]) => (
              <div key={label} className="gm-admin-metric p-6">
                <p className="text-sm text-slate-400">
                  {label}
                </p>
                <p className="gm-admin-metric-value mt-2">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {tabs.map(item => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={"gm-admin-tab " +
                  (tab === item.id ? "is-active" : "")}
              >
                {item.label}
              </button>
            ))}
          </div>

          {(tab === "standings" || tab === "rosters") && (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <label htmlFor="history-season">
                Season
              </label>
              <select
                id="history-season"
                value={archive?.season ?? ""}
                onChange={event =>
                  setSelectedSeason(Number(event.target.value))
                }
                className="gm-admin-control"
              >
                {archives.map(entry => (
                  <option key={entry.season} value={entry.season}>
                    {entry.season}
                  </option>
                ))}
              </select>

              {tab === "rosters" && (
                <>
                  <label htmlFor="history-team">
                    Organization
                  </label>
                  <select
                    id="history-team"
                    value={rosterTeamId ?? ""}
                    onChange={event =>
                      setSelectedTeam(Number(event.target.value))
                    }
                    className="gm-admin-control"
                  >
                    {archive?.teamRosters.map(team => (
                      <option key={team.teamId} value={team.teamId}>
                        {team.teamName}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          )}

          <section className={`mt-6 overflow-x-auto ${panel}`}>
            {tab === "overview" && (
              <table className="gm-table w-full text-left text-sm">
                <thead className="gm-admin-table-header">
                  <tr>
                    {[
                      "Season",
                      "Record",
                      "Win %",
                      "Postseason",
                      "World Series Champion",
                    ].map(label => (
                      <th key={label} className="p-3">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {archives.map(entry => {
                    const record = entry.standings.teams.find(
                      team => team.teamId === franchise?.teamId
                    );

                    const playoff = entry.postseasonStatistics.find(
                      team => team.teamId === franchise?.teamId
                    );

                    return (
                      <tr
                        key={entry.season}
                        className="border-t border-slate-700"
                      >
                        <td className="p-3 font-bold">
                          {entry.season}
                        </td>
                        <td className="p-3">
                          {record
                            ? `${record.wins}-${record.losses}`
                            : "—"}
                        </td>
                        <td className="p-3">
                          {record && record.wins + record.losses > 0
                            ? (record.wins /
                                (record.wins + record.losses)).toFixed(3)
                            : "—"}
                        </td>
                        <td className="p-3">
                          {playoff?.worldSeriesChampion
                            ? "World Series Champion"
                            : playoff?.worldSeriesRunnerUp
                              ? "World Series Runner-up"
                              : playoff
                                ? playoff.eliminatedRound ?? "Qualified"
                                : "Did not qualify"}
                        </td>
                        <td className="p-3">
                          <span className="gm-admin-team">
                            <img
                              src={`https://www.mlbstatic.com/team-logos/${entry.worldSeriesChampionTeamId}.svg`}
                              alt=""
                              loading="lazy"
                              onError={event => {
                                event.currentTarget.style.visibility = "hidden";
                              }}
                            />
                            {teamName(entry.worldSeriesChampionTeamId)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {tab === "standings" && (
              <table className="gm-table w-full text-left text-sm">
                <thead className="gm-admin-table-header">
                  <tr>
                    {["Rank", "Team", "W", "L", "PCT", "RS", "RA", "DIFF"].map(
                      label => (
                        <th key={label} className="p-3">{label}</th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {standings.map((team, index) => (
                    <tr
                      key={team.teamId}
                      className={`border-t border-slate-700 ${
                        team.teamId === franchise?.teamId
                          ? "gm-admin-own-team"
                          : ""
                      }`}
                    >
                      <td className="p-3">{index + 1}</td>
                      <td className="p-3 font-semibold">
                        <span className="gm-admin-team">
                          <img
                            src={`https://www.mlbstatic.com/team-logos/${team.teamId}.svg`}
                            alt=""
                            loading="lazy"
                            onError={event => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          {teamName(team.teamId)}
                        </span>
                      </td>
                      <td className="p-3">{team.wins}</td>
                      <td className="p-3">{team.losses}</td>
                      <td className="p-3">
                        {(team.wins /
                          Math.max(1, team.wins + team.losses)).toFixed(3)}
                      </td>
                      <td className="p-3">{team.runsScored}</td>
                      <td className="p-3">{team.runsAllowed}</td>
                      <td className="p-3">
                        {team.runsScored - team.runsAllowed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === "championships" && (
              <div className="space-y-4">
                {archives.map(entry => (
                  <div
                    key={entry.season}
                    className="gm-admin-championship p-5"
                  >
                    <p className="text-sm text-slate-400">
                      {entry.season} World Series
                    </p>
                    <div className="gm-admin-champion mt-4">
                      <img
                        src={`https://www.mlbstatic.com/team-logos/${entry.worldSeriesChampionTeamId}.svg`}
                        alt=""
                        onError={event => {
                          event.currentTarget.style.visibility = "hidden";
                        }}
                      />
                      <div>
                        <p className="gm-eyebrow">World Series Champion</p>
                        <h2 className="mt-2 text-xl font-bold">
                          {teamName(entry.worldSeriesChampionTeamId)}
                        </h2>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-slate-300">
                      Runner-up: {teamName(entry.worldSeriesRunnerUpTeamId)}
                    </p>
                    <p className="mt-2 text-sm text-slate-400">
                      AL Champion: {teamName(entry.americanLeagueChampionTeamId)}
                    </p>
                    <p className="text-sm text-slate-400">
                      NL Champion: {teamName(entry.nationalLeagueChampionTeamId)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {tab === "rosters" && (
              <>
                <h2 className="text-xl font-bold">
                  {archivedRoster?.teamName ?? "Archived Roster"}
                </h2>

                <p className="mt-2 text-sm text-slate-400">
                  {archive?.season} — {rosterPlayers.length} players
                </p>

                <p className="mt-2 text-sm text-slate-300">
                  Archived payroll: {archivedRoster
                    ? `$${archivedRoster.payrollMillions.toFixed(2)}M${
                        archivedRoster.payrollKnown ? "" : " (partial)"
                      }`
                    : "Unavailable"}
                </p>

                <table className="gm-table mt-5 w-full text-left text-sm">
                  <thead className="gm-admin-table-header">
                    <tr>
                      {["Player", "Age", "Position", "Roster Status", "Salary"].map(
                        label => (
                          <th key={label} className="p-3">{label}</th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {rosterPlayers.map(player => (
                      <tr
                        key={player.id}
                        className="border-t border-slate-700"
                      >
                        <td className="p-3 font-semibold">
                          <span className="gm-admin-team">
                            <img
                              src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${player.id}/headshot/67/current`}
                              alt=""
                              loading="lazy"
                              onError={event => {
                                event.currentTarget.style.visibility = "hidden";
                              }}
                            />
                            {player.name}
                          </span>
                        </td>
                        <td className="p-3">{player.age ?? "—"}</td>
                        <td className="p-3">{player.position}</td>
                        <td className="p-3">{player.rosterStatus}</td>
                        <td className="p-3">
                          {player.salaryMillions === null
                            ? "Unknown"
                            : `$${player.salaryMillions.toFixed(2)}M`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {rosterPlayers.length === 0 && (
                  <p className="mt-4 text-slate-400">
                    No archived players available.
                  </p>
                )}
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
