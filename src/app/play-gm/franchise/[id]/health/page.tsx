"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import {
  getFranchise,
} from "@/lib/play-gm/franchiseStorage";

import {
  updateFranchiseUniverse,
} from "@/lib/play-gm/updateFranchiseUniverse";

import {
  evaluateInjuredListEligibility,
  placePlayerOnInjuredList,
} from "@/lib/play-gm/placePlayerOnInjuredList";

import {
  evaluateInjuredListReinstatement,
  reinstateInjuredListPlayer,
} from "@/lib/play-gm/recoverInjuredPlayer";

import type {
  GMInjuredListType,
} from "@/lib/play-gm/playerHealthTypes";

type Franchise = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

type HealthTab =
  | "injuries"
  | "injured-list"
  | "fatigue";

const listTypes: GMInjuredListType[] = [
  "7-day",
  "10-day",
  "15-day",
  "60-day",
];

function fatigueLabel(value: number) {
  if (value >= 80) return "Exhausted";
  if (value >= 60) return "High fatigue";
  if (value >= 35) return "Moderate";
  if (value >= 20) return "Light fatigue";
  return "Fresh";
}

function fatigueColor(value: number) {
  if (value >= 80) return "bg-red-500";
  if (value >= 60) return "bg-orange-500";
  if (value >= 35) return "bg-yellow-500";
  return "bg-green-500";
}

export default function PlayerHealthPage() {
  const params = useParams<{ id: string }>();

  const [franchise, setFranchise] =
    useState<Franchise | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [tab, setTab] =
    useState<HealthTab>("injuries");

  const [search, setSearch] = useState("");

  const [rosterFilter, setRosterFilter] =
    useState("active");

  const [injuryFilter, setInjuryFilter] =
    useState("current");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const save = await getFranchise(params.id);

        if (!cancelled) {
          setFranchise(save ?? null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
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
        Loading player health...
      </main>
    );
  }

  if (!franchise?.universe) {
    return (
      <main className="p-8 text-white">
        {error || "Franchise unavailable."}
      </main>
    );
  }

  const universe = franchise.universe;
  const teamId = franchise.teamId;
  const health = universe.playerHealth;

  const players = universe.players.filter(
    player => player.organizationId === teamId
  );

  const playerMap = new Map(
    players.map(player => [player.id, player])
  );

  const fatigueMap = new Map(
    (health?.fatigue ?? []).map(
      row => [row.playerId, row]
    )
  );

  const injuries = (health?.injuries ?? []).filter(
    row => playerMap.has(row.playerId)
  );

  const activeInjuries = injuries.filter(
    row => row.status !== "recovered"
  );

  const injuredList =
    (health?.injuredListRecords ?? []).filter(
      row => row.teamId === teamId
    );

  const activeIL = injuredList.filter(
    row => row.status === "active"
  );

  const activePlayers = players.filter(
    player => player.onActiveRoster
  );

  const highFatigue = activePlayers.filter(
    player =>
      (fatigueMap.get(player.id)?.fatigue ?? 0)
        >= 60
  );

  const rosterLimit =
    universe.currentDate.slice(5, 7) === "09"
      ? 28 : 26;

  const matchesSearch = (playerId: number) => {
    const player = playerMap.get(playerId);

    return (
      !search.trim() ||
      (player?.name ?? "")
        .toLowerCase()
        .includes(search.toLowerCase().trim())
    );
  };

  async function manageIL(
    playerId: number,
    listType?: GMInjuredListType
  ) {
    if (!franchise || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const saved = await updateFranchiseUniverse(
        franchise.id,
        current => {
          if (listType) {
            return placePlayerOnInjuredList(
              current,
              teamId,
              playerId,
              listType
            );
          }

          const limit =
            current.currentDate.slice(5, 7) === "09"
              ? 28 : 26;

          return reinstateInjuredListPlayer(
            current,
            teamId,
            playerId,
            limit
          );
        },
        franchise.revision ?? 0
      );

      setFranchise(saved);

      setMessage(
        listType
          ? "Player placed on the injured list."
          : "Player reinstated successfully."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete roster move."
      );
    } finally {
      setBusy(false);
    }
  }

  const fatiguePlayers = players
    .filter(player =>
      rosterFilter === "all" ||
      (
        rosterFilter === "active" &&
        player.onActiveRoster
      ) ||
      (
        rosterFilter === "40-man" &&
        player.onFortyMan
      )
    )
    .filter(player => matchesSearch(player.id))
    .sort((a, b) =>
      (fatigueMap.get(b.id)?.fatigue ?? 0) -
      (fatigueMap.get(a.id)?.fatigue ?? 0) ||
      a.name.localeCompare(b.name)
    );

  const visibleInjuries = injuries
    .filter(row =>
      injuryFilter === "all" ||
      row.status !== "recovered"
    )
    .filter(row => matchesSearch(row.playerId))
    .sort((a, b) =>
      b.injuryDate.localeCompare(a.injuryDate)
    );

  const visibleIL = injuredList
    .filter(row =>
      injuryFilter === "all" ||
      row.status === "active"
    )
    .filter(row => matchesSearch(row.playerId));

  return (
    <main className="gm-content gm-operations-screen gm-health-screen">
      <Link
        href={`/play-gm/franchise/${params.id}`}
        className="gm-eyebrow"
      >
        Back to Franchise Headquarters
      </Link>

      <header className="mb-8 mt-5">
        <h1 className="gm-operations-title">
          Player Health Center
        </h1>

        <p className="mt-2 text-slate-400">
          {franchise.teamName} | {universe.currentDate}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Active Injuries", activeInjuries.length],
          ["Injured List", activeIL.length],
          ["High Fatigue", highFatigue.length],
          [
            "Active Roster",
            `${activePlayers.length}/${rosterLimit}`,
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="gm-panel p-5"
          >
            <p className="text-sm text-slate-400">
              {label}
            </p>

            <p className="mt-2 gm-stat-value">
              {value}
            </p>
          </div>
        ))}
      </div>

      {!health && (
        <div className="mt-6 gm-panel p-5 text-slate-300">
          Advance the franchise calendar to initialize
          player health tracking.
        </div>
      )}

      {error && (
        <p className="mt-5 rounded-lg bg-red-500/10 p-4 text-red-300">
          {error}
        </p>
      )}

      {message && (
        <p className="mt-5 rounded-lg bg-green-500/10 p-4 text-green-300">
          {message}
        </p>
      )}

      <div className="gm-operations-tabs mt-8 flex flex-wrap gap-2">
        {([
          ["injuries", "Injuries"],
          ["injured-list", "Injured List"],
          ["fatigue", "Player Fatigue"],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`rounded-lg px-4 py-3 text-sm font-semibold ${
              tab === value
                ? "bg-blue-600 text-white"
                : "bg-[#10253e] text-slate-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="my-5 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search players..."
          className="gm-game-input"
        />

        {tab === "fatigue" ? (
          <select
            value={rosterFilter}
            onChange={event =>
              setRosterFilter(event.target.value)
            }
            className="gm-game-input"
          >
            <option value="active">Active roster</option>
            <option value="40-man">40-man roster</option>
            <option value="all">Entire organization</option>
          </select>
        ) : (
          <select
            value={injuryFilter}
            onChange={event =>
              setInjuryFilter(event.target.value)
            }
            className="gm-game-input"
          >
            <option value="current">Current records</option>
            <option value="all">All records</option>
          </select>
        )}
      </div>

      {tab === "injuries" && (
        <div className="space-y-4">
          {visibleInjuries.length === 0 && (
            <p className="gm-panel p-6 text-slate-400">
              No matching injury records.
            </p>
          )}

          {visibleInjuries.map(injury => {
            const player =
              playerMap.get(injury.playerId);

            const alreadyOnIL = activeIL.some(
              row => row.playerId === injury.playerId
            );

            return (
              <section
                key={injury.id}
                className="gm-panel p-5"
              >
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="gm-section-heading">
                      {player?.name}
                      <span className="ml-2 text-sm text-slate-400">
                        {player?.position}
                      </span>
                    </h2>

                    <p className="mt-1 text-slate-300">
                      {injury.injuryName}
                    </p>
                  </div>

                  <span className="capitalize text-sm text-slate-300">
                    {injury.severity} | {injury.status}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 text-sm text-slate-300 sm:grid-cols-3">
                  <p>Injured: {injury.injuryDate}</p>
                  <p>
                    Estimated recovery:{" "}
                    {injury.estimatedRecoveryDate}
                  </p>
                  <p>
                    Actual recovery:{" "}
                    {injury.actualRecoveryDate ?? "Pending"}
                  </p>
                </div>

                {injury.status !== "recovered" &&
                  !alreadyOnIL && (
                    <div className="mt-5 flex flex-wrap gap-2">
                      {listTypes.map(type => {
                        const eligibility =
                          evaluateInjuredListEligibility(
                            universe,
                            teamId,
                            injury.playerId,
                            type
                          );

                        return (
                          <button
                            key={type}
                            disabled={
                              busy || !eligibility.eligible
                            }
                            title={
                              eligibility.reason ??
                              "Place player on injured list"
                            }
                            onClick={() =>
                              void manageIL(
                                injury.playerId,
                                type
                              )
                            }
                            className="gm-button gm-button-primary text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            {type} IL
                          </button>
                        );
                      })}
                    </div>
                  )}

                {alreadyOnIL && (
                  <p className="mt-4 text-sm text-yellow-300">
                    Currently on the injured list
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}

      {tab === "injured-list" && (
        <div className="space-y-4">
          {visibleIL.length === 0 && (
            <p className="gm-panel p-6 text-slate-400">
              No matching injured list records.
            </p>
          )}

          {visibleIL.map(record => {
            const player =
              playerMap.get(record.playerId);

            const eligibility =
              evaluateInjuredListReinstatement(
                universe,
                teamId,
                record.playerId,
                rosterLimit
              );

            return (
              <section
                key={record.id}
                className="gm-panel p-5"
              >
                <h2 className="gm-section-heading">
                  {player?.name ??
                    `Player ${record.playerId}`}
                </h2>

                <p className="mt-1 capitalize text-slate-300">
                  {record.listType} IL | {record.status}
                </p>

                <div className="mt-4 grid gap-3 text-sm text-slate-300 sm:grid-cols-3">
                  <p>
                    Placement: {record.placementDate}
                  </p>
                  <p>
                    Earliest return:{" "}
                    {record.earliestReinstatementDate}
                  </p>
                  <p>
                    Reinstated:{" "}
                    {record.reinstatementDate ?? "Pending"}
                  </p>
                </div>

                {record.status === "active" && (
                  <div className="mt-5">
                    <button
                      disabled={
                        busy || !eligibility.eligible
                      }
                      onClick={() =>
                        void manageIL(record.playerId)
                      }
                      className="gm-button gm-button-primary text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      Reinstate Player
                    </button>

                    {!eligibility.eligible && (
                      <p className="mt-2 text-sm text-slate-400">
                        {eligibility.reason}
                      </p>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {tab === "fatigue" && (
        <div className="overflow-x-auto gm-panel">
          <table className="gm-table w-full whitespace-nowrap text-left text-sm">
            <thead className="border-b border-slate-700 text-slate-400">
              <tr>
                {[
                  "Player",
                  "Position",
                  "Fatigue",
                  "Readiness",
                  "Consecutive Games",
                  "Rest Days",
                  "Recent PA",
                  "Recent BF",
                  "Last Game",
                ].map(label => (
                  <th key={label} className="p-4">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {fatiguePlayers.map(player => {
                const record =
                  fatigueMap.get(player.id);

                const value = record?.fatigue ?? 0;

                return (
                  <tr
                    key={player.id}
                    className="border-b border-slate-700/50"
                  >
                    <td className="p-4 font-semibold">
                      {player.name}
                    </td>

                    <td className="p-4">
                      {player.position}
                    </td>

                    <td className="p-4">
                      {record ? (
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-700">
                            <div
                              className={`h-full rounded-full ${fatigueColor(value)}`}
                              style={{
                                width: `${value}%`,
                              }}
                            />
                          </div>

                          {value.toFixed(0)}
                        </div>
                      ) : "—"}
                    </td>

                    <td className="p-4">
                      {record
                        ? fatigueLabel(value)
                        : "Not tracked"}
                    </td>

                    <td className="p-4">
                      {record?.consecutiveGamesPlayed ?? "—"}
                    </td>

                    <td className="p-4">
                      {record?.consecutiveDaysRested ?? "—"}
                    </td>

                    <td className="p-4">
                      {record?.recentPlateAppearances ?? "—"}
                    </td>

                    <td className="p-4">
                      {record?.recentBattersFaced ?? "—"}
                    </td>

                    <td className="p-4">
                      {record?.lastGameDate ?? "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {fatiguePlayers.length === 0 && (
            <p className="p-6 text-slate-400">
              No players match the selected filters.
            </p>
          )}
        </div>
      )}
    </main>
  );
}
