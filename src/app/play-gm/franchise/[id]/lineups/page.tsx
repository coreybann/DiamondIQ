"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  getFranchise,
} from "@/lib/play-gm/franchiseStorage";

import {
  getTeamLineupConfiguration,
} from "@/lib/play-gm/persistTeamLineupConfigurations";

import {
  saveFranchiseBattingLineup,
} from "@/lib/play-gm/updateTeamBattingLineup";

import {
  saveFranchiseManagementModes,
} from "@/lib/play-gm/updateTeamManagementModes";

import {
  GM_LINEUP_POSITIONS,
} from "@/lib/play-gm/validateBattingLineup";

import type {
  GMDefensivePosition,
  GMLineupOpponentHand,
} from "@/lib/play-gm/teamLineupTypes";

type Franchise = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

type EditableSlot = {
  battingOrder: number;
  playerId: number;
  defensivePosition: GMDefensivePosition;
};

const selectClass =
  "gm-management-select";

import { useParams } from "next/navigation";

export default function FranchiseLineupsPage() {
  const params = useParams<{ id: string }>();
  const [franchise, setFranchise] =
    useState<Franchise | null>(null);

  const [hand, setHand] =
    useState<GMLineupOpponentHand>("R");

  const [slots, setSlots] =
    useState<EditableSlot[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let active = true;

    getFranchise(params.id)
      .then(result => {
        if (!active) return;

        if (!result?.universe) {
          setError("Franchise universe not found.");
          return;
        }

        setFranchise(result);
      })
      .catch(reason => {
        if (active) setError(String(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params.id]);

  useEffect(() => {
    if (!franchise?.universe) return;

    const configuration = getTeamLineupConfiguration(
      franchise.universe,
      franchise.teamId
    );

    const saved = configuration.battingLineups.find(
      lineup => lineup.opponentHand === hand
    );

    setSlots(
      saved?.slots.length === 9
        ? structuredClone(saved.slots).sort(
            (a, b) => a.battingOrder - b.battingOrder
          )
        : GM_LINEUP_POSITIONS.map(
            (position, index) => ({
              battingOrder: index + 1,
              playerId: 0,
              defensivePosition: position,
            })
          )
    );

    setDirty(false);
  }, [franchise, hand]);

  if (loading) {
    return (
      <main className="p-8 text-white">
        Loading lineup management...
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

  const configuration = getTeamLineupConfiguration(
    universe,
    franchise.teamId
  );

  const hitters = universe.players.filter(player =>
    player.organizationId === franchise.teamId &&
    player.rosterStatus === "active" &&
    player.onActiveRoster &&
    player.onFortyMan &&
    !["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    )
  ).sort((a, b) => a.name.localeCompare(b.name));

  const eligibleIds = new Set(
    hitters.map(player => player.id)
  );

  const complete =
    slots.length === 9 &&
    slots.every(slot => eligibleIds.has(slot.playerId)) &&
    new Set(slots.map(slot => slot.playerId)).size === 9 &&
    new Set(
      slots.map(slot => slot.defensivePosition)
    ).size === 9;

  function editSlot(
    index: number,
    changes: Partial<EditableSlot>
  ) {
    setSlots(current =>
      current.map((slot, row) =>
        row === index
          ? { ...slot, ...changes }
          : slot
      )
    );

    setDirty(true);
    setMessage("");
    setError("");
  }

  function moveSlot(index: number, direction: number) {
    const destination = index + direction;

    if (destination < 0 || destination >= slots.length) {
      return;
    }

    setSlots(current => {
      const next = [...current];

      [next[index], next[destination]] = [
        next[destination], next[index],
      ];

      return next.map((slot, row) => ({
        ...slot,
        battingOrder: row + 1,
      }));
    });

    setDirty(true);
    setMessage("");
  }

  function changeHand(next: GMLineupOpponentHand) {
    if (next === hand) return;

    if (
      dirty &&
      !window.confirm("Discard unsaved lineup changes?")
    ) {
      return;
    }

    setHand(next);
    setError("");
    setMessage("");
  }

  async function saveLineup() {
    if (!franchise || !complete) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await saveFranchiseBattingLineup(
        franchise.id,
        franchise.teamId,
        {
          opponentHand: hand,
          slots,
        },
        franchise.revision ?? 0
      );

      const saved = await getFranchise(franchise.id);

      if (!saved?.universe) {
        throw new Error("Unable to reload saved lineup.");
      }

      setFranchise(saved);
      setDirty(false);
      setMessage("Batting lineup saved successfully.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : String(reason)
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeManagement(
    mode: "automatic" | "manual"
  ) {
    if (!franchise) return;

    if (
      dirty &&
      !window.confirm("Discard unsaved lineup changes?")
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await saveFranchiseManagementModes(
        franchise.id,
        franchise.teamId,
        { lineupManagement: mode },
        franchise.revision ?? 0
      );

      const saved = await getFranchise(franchise.id);

      if (!saved?.universe) {
        throw new Error("Unable to reload franchise.");
      }

      setFranchise(saved);
      setMessage(
        mode === "automatic"
          ? "Automatic lineup management enabled."
          : "Manual lineup management enabled."
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : String(reason)
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="gm-screen gm-content gm-management-screen">
      <Link
        href={"/play-gm/franchise/" + params.id}
        className="gm-button"
      >
        ← Headquarters
      </Link>

      <Link
        href={"/play-gm/franchise/" + params.id + "/pitching"}
        className="gm-button gm-management-switch"
      >
        Pitching Management
      </Link>

      <div className="gm-management-heading">
        <p className="gm-eyebrow">
          {franchise.teamName} · {universe.season}
        </p>

        <h1 className="gm-management-title">
          Lineup Management
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Customize batting orders and defensive assignments.
        </p>
      </div>

      <section className="gm-panel gm-management-panel">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-bold">Lineup Management Mode</h2>
            <p className="mt-1 text-sm text-slate-400">
              Automatic management selects the lineup for you.
              Manual management uses your saved preferences.
            </p>
          </div>

          <div className="flex gap-2">
            {(["automatic", "manual"] as const).map(mode => (
              <button
                key={mode}
                disabled={saving}
                onClick={() => changeManagement(mode)}
                className={
                  "rounded-lg px-4 py-2 text-sm font-semibold capitalize " +
                  (configuration.lineupManagement === mode
                    ? "gm-management-selected"
                    : "gm-management-unselected")
                }
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="gm-management-metrics">
        {[
          ["Eligible Hitters", String(hitters.length)],
          ["Assigned Hitters", String(
            slots.filter(slot =>
              eligibleIds.has(slot.playerId)
            ).length
          ) + "/9"],
          ["Lineup Status", complete ? "Ready" : "Incomplete"],
        ].map(([label, value]) => (
          <div
            key={label}
            className="gm-panel gm-management-metric"
          >
            <p className="text-xs uppercase text-slate-400">
              {label}
            </p>
            <p className="mt-2 text-2xl font-bold">
              {value}
            </p>
          </div>
        ))}
      </div>

      <section className="gm-panel gm-management-panel">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-bold">
            Batting Order
          </h2>

          <div className="flex gap-2">
            {(["R", "L"] as const).map(value => (
              <button
                key={value}
                disabled={saving}
                onClick={() => changeHand(value)}
                className={
                  "rounded-lg px-4 py-2 text-sm font-semibold " +
                  (hand === value
                    ? "gm-management-selected"
                    : "gm-management-unselected")
                }
              >
                vs. {value}HP
              </button>
            ))}
          </div>
        </div>

        {hitters.length < 9 && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
            Your active roster has fewer than nine eligible
            hitters. Complete your roster before saving a lineup.
          </div>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="gm-table gm-management-table">
            <thead className="border-b border-slate-700 text-xs uppercase text-slate-400">
              <tr>
                <th className="p-3">Order</th>
                <th className="p-3">Player</th>
                <th className="p-3">Position</th>
                <th className="p-3">Bats</th>
                <th className="p-3">Reorder</th>
              </tr>
            </thead>

            <tbody>
              {slots.map((slot, index) => {
                const player = hitters.find(
                  entry => entry.id === slot.playerId
                );

                return (
                  <tr
                    key={index}
                    className="border-b border-slate-700/60"
                  >
                    <td className="p-3 gm-management-order">
                      {index + 1}
                    </td>

                    <td className="p-3">
                      <select
                        className={selectClass}
                        disabled={saving}
                        value={slot.playerId}
                        onChange={event => editSlot(index, {
                          playerId: Number(event.target.value),
                        })}
                      >
                        <option value={0}>Select player</option>

                        {slot.playerId !== 0 && !player && (
                          <option value={slot.playerId}>
                            Unavailable player
                          </option>
                        )}

                        {hitters.map(hitter => (
                          <option
                            key={hitter.id}
                            value={hitter.id}
                            disabled={slots.some(
                              (other, row) =>
                                row !== index &&
                                other.playerId === hitter.id
                            )}
                          >
                            {hitter.name} ({hitter.position})
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="p-3">
                      <select
                        className={selectClass}
                        disabled={saving}
                        value={slot.defensivePosition}
                        onChange={event => editSlot(index, {
                          defensivePosition:
                            event.target.value as GMDefensivePosition,
                        })}
                      >
                        {GM_LINEUP_POSITIONS.map(position => (
                          <option key={position} value={position}>
                            {position}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="p-3 text-slate-300">
                      {player?.bats ?? "—"}
                    </td>

                    <td className="p-3">
                      <div className="flex gap-2">
                        <button
                          disabled={saving || index === 0}
                          onClick={() => moveSlot(index, -1)}
                          className="gm-button gm-management-reorder"
                          aria-label="Move hitter up"
                        >
                          ↑
                        </button>

                        <button
                          disabled={saving || index === 8}
                          onClick={() => moveSlot(index, 1)}
                          className="gm-button gm-management-reorder"
                          aria-label="Move hitter down"
                        >
                          ↓
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-slate-400">
            {dirty
              ? "Unsaved changes"
              : "Each lineup requires nine unique hitters and positions."}
          </p>

          <button
            disabled={!complete || saving}
            onClick={saveLineup}
            className="gm-button gm-button-primary"
          >
            {saving ? "Saving..." : "Save Batting Lineup"}
          </button>
        </div>

        {error && (
          <p className="mt-4 text-sm text-red-400">{error}</p>
        )}

        {message && (
          <p className="mt-4 text-sm text-green-400">{message}</p>
        )}
      </section>

      <section className="gm-panel gm-management-panel">
        <h2 className="font-bold">Available Hitters</h2>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {hitters.map(player => (
            <div
              key={player.id}
              className="gm-management-player"
            >
              <Link
                href={"/play-gm/franchise/" + params.id + "/players/" + player.id}
                className="gm-management-player-link"
              >
                {player.name}
              </Link>
              <span className="text-slate-400">
                {player.position} · {player.bats}
              </span>
            </div>
          ))}
        </div>

        {hitters.length === 0 && (
          <p className="mt-3 text-sm text-slate-400">
            No eligible active-roster hitters.
          </p>
        )}
      </section>
    </main>
  );
}
