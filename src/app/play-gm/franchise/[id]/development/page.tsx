"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import {
  getFranchise,
} from "@/lib/play-gm/franchiseStorage";

import type {
  FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

type Tab =
  | "ratings"
  | "prospects"
  | "changes"
  | "events";

type Sort =
  | "talent"
  | "potential"
  | "improvement"
  | "decline"
  | "age";

function rating(value: number | null) {
  return value === null
    ? "—"
    : value.toFixed(1);
}

function change(value: number | null) {
  if (value === null) return "—";

  return (
    (value > 0 ? "+" : "") +
    value.toFixed(1)
  );
}

function changeColor(value: number | null) {
  return value === null || value === 0
    ? "text-slate-400"
    : value > 0
      ? "text-emerald-400"
      : "text-red-400";
}

export default function DevelopmentCenter() {
  const params = useParams<{ id: string }>();

  const [franchise, setFranchise] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [tab, setTab] =
    useState<Tab>("ratings");

  const [team, setTeam] = useState("franchise");
  const [role, setRole] = useState("all");
  const [search, setSearch] = useState("");

  const [sort, setSort] =
    useState<Sort>("talent");

  const [pageNumber, setPageNumber] =
    useState(1);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    getFranchise(params.id)
      .then(result => {
        if (!active) return;

        if (!result) {
          setError("Franchise not found.");
          return;
        }

        setFranchise(result);
      })
      .catch(reason => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load franchise."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params.id]);

  useEffect(() => {
    setPageNumber(1);
  }, [tab, team, role, search, sort]);

  if (loading) {
    return (
      <main className="p-8 text-white">
        Loading player development...
      </main>
    );
  }

  if (error || !franchise?.universe) {
    return (
      <main className="p-8 text-white">
        {error || "Franchise universe unavailable."}
      </main>
    );
  }

  const universe = franchise.universe;
  const development = universe.playerDevelopment;

  const playerMap = new Map(
    universe.players.map(
      player => [player.id, player]
    )
  );

  const teamMap = new Map(
    universe.teams.map(
      item => [item.id, item.abbreviation]
    )
  );

  const records = (
    development?.records ?? []
  ).flatMap(record => {
    const player = playerMap.get(record.playerId);

    if (!player) return [];

    const talentChange =
      record.currentTalent !== null &&
      record.baselineTalent !== null
        ? record.currentTalent -
          record.baselineTalent
        : null;

    return [{
      player,
      record,
      talentChange,
    }];
  });

  const organization = records.filter(
    item =>
      item.player.organizationId ===
      franchise.teamId
  );

  const rated = organization.filter(
    item => item.record.currentTalent !== null
  );

  const improved = organization.filter(
    item => (item.talentChange ?? 0) > 0
  );

  const declined = organization.filter(
    item => (item.talentChange ?? 0) < 0
  );

  const prospects = organization.filter(
    item =>
      item.player.age !== null &&
      item.player.age <= 26 &&
      item.player.rosterStatus === "minor-league"
  );

  function matchesTeam(
    organizationId: number | null
  ) {
    if (team === "all") return true;

    if (team === "free-agents") {
      return organizationId === null;
    }

    return organizationId === (
      team === "franchise"
        ? franchise!.teamId
        : Number(team)
    );
  }

  const query = search.trim().toLowerCase();

  const filtered = records.filter(item => {
    if (!matchesTeam(
      item.player.organizationId
    )) return false;

    if (
      role !== "all" &&
      item.record.role !== role
    ) return false;

    if (
      query &&
      !item.player.name.toLowerCase()
        .includes(query)
    ) return false;

    if (tab === "prospects") {
      return (
        item.player.age !== null &&
        item.player.age <= 26 &&
        item.player.rosterStatus === "minor-league"
      );
    }

    if (tab === "changes") {
      return (
        item.talentChange !== null &&
        item.talentChange !== 0
      );
    }

    return true;
  });

  filtered.sort((a, b) => {
    let result = 0;

    if (sort === "potential") {
      result =
        (b.record.potentialTalent ?? -1) -
        (a.record.potentialTalent ?? -1);
    } else if (sort === "improvement") {
      result =
        (b.talentChange ?? -Infinity) -
        (a.talentChange ?? -Infinity);
    } else if (sort === "decline") {
      result =
        (a.talentChange ?? Infinity) -
        (b.talentChange ?? Infinity);
    } else if (sort === "age") {
      result =
        (a.player.age ?? 999) -
        (b.player.age ?? 999);
    } else {
      result =
        (b.record.currentTalent ?? -1) -
        (a.record.currentTalent ?? -1);
    }

    return result ||
      a.player.name.localeCompare(b.player.name);
  });

  const events = (
    development?.events ?? []
  ).filter(event => {
    const player = playerMap.get(event.playerId);

    if (!player) return team === "all" &&
      role === "all" && !query;

    const record = development?.records.find(
      item => item.playerId === player.id
    );

    return (
      matchesTeam(player.organizationId) &&
      (role === "all" || record?.role === role) &&
      (!query ||
        player.name.toLowerCase().includes(query))
    );
  }).sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const pageSize = 50;

  const count = tab === "events"
    ? events.length
    : filtered.length;

  const totalPages = Math.max(
    1,
    Math.ceil(count / pageSize)
  );

  const currentPage = Math.min(
    pageNumber,
    totalPages
  );

  const offset = (currentPage - 1) * pageSize;

  const tabs: {
    id: Tab;
    label: string;
  }[] = [
    { id: "ratings", label: "Player Ratings" },
    { id: "prospects", label: "Prospects" },
    { id: "changes", label: "Development Changes" },
    { id: "events", label: "Event History" },
  ];

  const selectClass =
    "rounded-lg border border-blue-400/20 " +
    "bg-[#0b1c30] px-3 py-2 text-sm text-white";

  return (
    <main className="gm-content gm-operations-screen gm-development-screen">
      <Link
        href={`/play-gm/franchise/${params.id}`}
        className="gm-button"
      >
        ← Franchise Headquarters
      </Link>

      <div className="mt-6">
        <p className="gm-eyebrow">
          {franchise.teamName} · {universe.season}
        </p>

        <h1 className="mt-2 gm-operations-title">
          Player Development Center
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Monitor player talent, future potential,
          progression, regression, and career development.
        </p>

        <p className="mt-3 text-xs text-slate-400">
          Franchise date: {universe.currentDate}
          {" · "}
          Last development round: {
            development?.lastProcessedDate ??
            "Not processed"
          }
        </p>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Rated Players", rated.length],
          ["Unrated Players", organization.length - rated.length],
          ["Improved", improved.length],
          ["Declined", declined.length],
          ["Minor League Prospects", prospects.length],
        ].map(([label, value]) => (
          <div
            key={label}
            className="gm-panel p-5"
          >
            <p className="text-xs text-slate-400">
              {label}
            </p>

            <p className="mt-2 gm-stat-value">
              {value}
            </p>
          </div>
        ))}
      </div>

      {!development ? (
        <div className="mt-6 gm-panel p-6">
          <h2 className="font-bold">
            Development not initialized
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Advance the franchise calendar to initialize
            player development ratings.
          </p>
        </div>
      ) : (
        <section className="mt-7 gm-panel p-5">
          <div className="gm-operations-tabs flex flex-wrap gap-2">
            {tabs.map(item => (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);

                  if (item.id === "prospects") {
                    setSort("potential");
                  } else if (item.id === "changes") {
                    setSort("improvement");
                  } else {
                    setSort("talent");
                  }
                }}
                className={
                  "rounded-lg px-4 py-2 text-sm font-semibold " +
                  (tab === item.id
                    ? "bg-blue-600 text-white"
                    : "bg-[#0b1c30] text-slate-300")
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <select
              aria-label="Organization"
              value={team}
              onChange={event =>
                setTeam(event.target.value)
              }
              className={selectClass}
            >
              <option value="franchise">
                My Organization
              </option>

              <option value="all">
                All Players
              </option>

              <option value="free-agents">
                Free Agents
              </option>

              {universe.teams.map(item => (
                <option
                  key={item.id}
                  value={item.id}
                >
                  {item.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Player role"
              value={role}
              onChange={event =>
                setRole(event.target.value)
              }
              className={selectClass}
            >
              <option value="all">All Roles</option>
              <option value="hitter">Hitters</option>
              <option value="pitcher">Pitchers</option>
            </select>

            {tab !== "events" && (
              <select
                aria-label="Sort players"
                value={sort}
                onChange={event =>
                  setSort(event.target.value as Sort)
                }
                className={selectClass}
              >
                <option value="talent">
                  Current Talent
                </option>

                <option value="potential">
                  Potential
                </option>

                <option value="improvement">
                  Most Improved
                </option>

                <option value="decline">
                  Largest Decline
                </option>

                <option value="age">
                  Youngest
                </option>
              </select>
            )}

            <input
              aria-label="Search players"
              value={search}
              onChange={event =>
                setSearch(event.target.value)
              }
              placeholder="Search players..."
              className={selectClass}
            />
          </div>

          <p className="mt-4 text-xs text-slate-400">
            {count} {tab === "events" ? "events" : "players"}
            {" · "}
            Page {currentPage} of {totalPages}
          </p>

          <div className="mt-4 overflow-x-auto">
            {tab === "events" ? (
              <table className="gm-table w-full whitespace-nowrap text-left text-sm">
                <thead className="text-xs text-slate-400">
                  <tr>
                    {[
                      "Date",
                      "Player",
                      "Event",
                      "Previous",
                      "Updated",
                      "Change",
                      "Description",
                    ].map(label => (
                      <th
                        key={label}
                        className="px-3 py-3"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {events.slice(
                    offset,
                    offset + pageSize
                  ).map(event => (
                    <tr
                      key={event.id}
                      className="border-t border-white/10"
                    >
                      <td className="p-3">
                        {event.date}
                      </td>

                      <td className="p-3 font-semibold">
                        {playerMap.get(event.playerId)?.name ??
                          `Player ${event.playerId}`}
                      </td>

                      <td className="p-3 capitalize">
                        {event.type.replaceAll("-", " ")}
                      </td>

                      <td className="p-3">
                        {rating(event.previousTalent)}
                      </td>

                      <td className="p-3">
                        {rating(event.updatedTalent)}
                      </td>

                      <td className={
                        "p-3 font-semibold " +
                        changeColor(
                          event.updatedTalent -
                          event.previousTalent
                        )
                      }>
                        {change(
                          event.updatedTalent -
                          event.previousTalent
                        )}
                      </td>

                      <td className="p-3 text-slate-300">
                        {event.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="gm-table w-full whitespace-nowrap text-left text-sm">
                <thead className="text-xs text-slate-400">
                  <tr>
                    {[
                      "Player",
                      "Team",
                      "Age",
                      "Pos",
                      "Stage",
                      "Baseline",
                      "Current",
                      "Potential",
                      "Change",
                      "Career Peak",
                      "Source",
                    ].map(label => (
                      <th
                        key={label}
                        className="px-3 py-3"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {filtered.slice(
                    offset,
                    offset + pageSize
                  ).map(({
                    player,
                    record,
                    talentChange,
                  }) => (
                    <tr
                      key={player.id}
                      className="border-t border-white/10"
                    >
                      <td className="p-3 font-semibold">
                        {player.name}
                      </td>

                      <td className="p-3">
                        {teamMap.get(
                          player.organizationId ?? -1
                        ) ?? "FA"}
                      </td>

                      <td className="p-3">
                        {player.age ?? "—"}
                      </td>

                      <td className="p-3">
                        {player.position}
                      </td>

                      <td className="p-3 capitalize">
                        {record.stage ?? "Unknown"}
                      </td>

                      <td className="p-3 text-slate-400">
                        {rating(record.baselineTalent)}
                      </td>

                      <td className="p-3 font-bold">
                        {rating(record.currentTalent)}
                      </td>

                      <td className="p-3 font-semibold text-blue-400">
                        {rating(record.potentialTalent)}
                      </td>

                      <td className={
                        "p-3 font-semibold " +
                        changeColor(talentChange)
                      }>
                        {change(talentChange)}
                      </td>

                      <td className="p-3">
                        {rating(record.careerPeakTalent)}
                      </td>

                      <td className="p-3 capitalize text-slate-400">
                        {record.ratingSource}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {count === 0 && (
            <p className="py-10 text-center text-sm text-slate-400">
              No matching {
                tab === "events" ? "events" : "players"
              } found.
            </p>
          )}

          <div className="mt-5 flex items-center justify-between">
            <button
              disabled={currentPage <= 1}
              onClick={() =>
                setPageNumber(currentPage - 1)
              }
              className="gm-button gm-button-primary text-sm disabled:opacity-30"
            >
              Previous
            </button>

            <span className="text-xs text-slate-400">
              Page {currentPage} / {totalPages}
            </span>

            <button
              disabled={currentPage >= totalPages}
              onClick={() =>
                setPageNumber(currentPage + 1)
              }
              className="gm-button gm-button-primary text-sm disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </section>
      )}

      <p className="mt-5 text-xs leading-relaxed text-slate-500">
        Talent and potential are simulated 20–80 ratings,
        not official scouting grades. Changes are measured
        against each player's initial talent rating.
        Development is processed approximately every 30
        franchise days. Event organization filters use
        current player ownership.
      </p>
    </main>
  );
}
