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
  saveFranchiseStartingRotation,
} from "@/lib/play-gm/updateTeamStartingRotation";

import {
  GM_BULLPEN_ROLES,
  saveFranchiseBullpen,
} from "@/lib/play-gm/updateTeamBullpen";

import {
  saveFranchiseManagementModes,
} from "@/lib/play-gm/updateTeamManagementModes";

import type {
  GMBullpenAssignment,
  GMBullpenRole,
} from "@/lib/play-gm/teamLineupTypes";

type Franchise = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

const selectClass =
  "gm-management-select";

const buttonClass =
  "gm-button gm-button-primary";

const roleLabels: Record<GMBullpenRole, string> = {
  closer: "Closer",
  setup: "Setup",
  "middle-relief": "Middle Relief",
  "long-relief": "Long Relief",
  specialist: "Specialist",
};

import { useParams } from "next/navigation";

export default function FranchisePitchingPage() {
  const params = useParams<{ id: string }>();
  const [franchise, setFranchise] =
    useState<Franchise | null>(null);

  const [rotation, setRotation] =
    useState<number[]>([0, 0, 0, 0, 0]);

  const [bullpen, setBullpen] =
    useState<GMBullpenAssignment[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rotationDirty, setRotationDirty] = useState(false);
  const [bullpenDirty, setBullpenDirty] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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

    setRotation(
      Array.from(
        { length: 5 },
        (_, index) =>
          configuration.startingRotation[index] ?? 0
      )
    );

    setBullpen(
      structuredClone(configuration.bullpen).sort(
        (a, b) => a.priority - b.priority
      )
    );

    setRotationDirty(false);
    setBullpenDirty(false);
  }, [franchise]);

  if (loading) {
    return (
      <main className="p-8 text-white">
        Loading pitching management...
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

  const pitchers = universe.players.filter(player =>
    player.organizationId === franchise.teamId &&
    player.rosterStatus === "active" &&
    player.onActiveRoster &&
    player.onFortyMan &&
    ["P", "SP", "RP", "CP"].includes(
      player.position.toUpperCase()
    )
  ).sort((a, b) => a.name.localeCompare(b.name));

  const eligibleIds = new Set(
    pitchers.map(player => player.id)
  );

  const rotationReady =
    rotation.length === 5 &&
    rotation.every(id => eligibleIds.has(id)) &&
    new Set(rotation).size === 5;

  const savedRotationIds = new Set(
    configuration.startingRotation
  );

  const availableRelievers = pitchers.filter(
    player => !savedRotationIds.has(player.id)
  );

  const bullpenReady =
    bullpen.every(entry =>
      eligibleIds.has(entry.playerId) &&
      !savedRotationIds.has(entry.playerId)
    ) &&
    new Set(
      bullpen.map(entry => entry.playerId)
    ).size === bullpen.length &&
    bullpen.filter(
      entry => entry.role === "closer"
    ).length <= 1;

  function clearFeedback() {
    setError("");
    setMessage("");
  }

  function editRotation(index: number, playerId: number) {
    setRotation(current =>
      current.map((id, row) =>
        row === index ? playerId : id
      )
    );

    setRotationDirty(true);
    clearFeedback();
  }

  function moveStarter(index: number, direction: number) {
    const destination = index + direction;

    if (destination < 0 || destination >= 5) return;

    setRotation(current => {
      const next = [...current];

      [next[index], next[destination]] = [
        next[destination], next[index],
      ];

      return next;
    });

    setRotationDirty(true);
    clearFeedback();
  }

  function editBullpen(
    index: number,
    changes: Partial<GMBullpenAssignment>
  ) {
    setBullpen(current =>
      current.map((entry, row) =>
        row === index
          ? { ...entry, ...changes }
          : entry
      )
    );

    setBullpenDirty(true);
    clearFeedback();
  }

  function addReliever() {
    const player = availableRelievers.find(
      candidate => !bullpen.some(
        entry => entry.playerId === candidate.id
      )
    );

    if (!player) return;

    setBullpen(current => [
      ...current,
      {
        playerId: player.id,
        role: "middle-relief",
        priority: current.length + 1,
      },
    ]);

    setBullpenDirty(true);
    clearFeedback();
  }

  function removeReliever(index: number) {
    setBullpen(current =>
      current.filter((_, row) => row !== index)
        .map((entry, row) => ({
          ...entry,
          priority: row + 1,
        }))
    );

    setBullpenDirty(true);
    clearFeedback();
  }

  function moveReliever(index: number, direction: number) {
    const destination = index + direction;

    if (
      destination < 0 ||
      destination >= bullpen.length
    ) return;

    setBullpen(current => {
      const next = [...current];

      [next[index], next[destination]] = [
        next[destination], next[index],
      ];

      return next.map((entry, row) => ({
        ...entry,
        priority: row + 1,
      }));
    });

    setBullpenDirty(true);
    clearFeedback();
  }

  async function persist(
    action: () => Promise<unknown>,
    success: string
  ) {
    if (!franchise) return;

    setSaving(true);
    clearFeedback();

    try {
      await action();

      const saved = await getFranchise(franchise.id);

      if (!saved?.universe) {
        throw new Error("Unable to reload franchise.");
      }

      setFranchise(saved);
      setMessage(success);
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

  async function saveRotation() {
    if (!franchise || !rotationReady) return;

    if (
      bullpenDirty &&
      !window.confirm("Discard unsaved bullpen changes?")
    ) return;

    await persist(
      () => saveFranchiseStartingRotation(
        franchise.id,
        franchise.teamId,
        rotation,
        franchise.revision ?? 0
      ),
      "Starting rotation saved successfully."
    );
  }

  async function saveBullpen() {
    if (!franchise || !bullpenReady || rotationDirty) {
      return;
    }

    await persist(
      () => saveFranchiseBullpen(
        franchise.id,
        franchise.teamId,
        bullpen.map((entry, index) => ({
          ...entry,
          priority: index + 1,
        })),
        franchise.revision ?? 0
      ),
      "Bullpen assignments saved successfully."
    );
  }

  async function changeManagement(
    mode: "automatic" | "manual"
  ) {
    if (!franchise) return;

    if (
      (rotationDirty || bullpenDirty) &&
      !window.confirm("Discard unsaved pitching changes?")
    ) return;

    await persist(
      () => saveFranchiseManagementModes(
        franchise.id,
        franchise.teamId,
        { pitchingManagement: mode },
        franchise.revision ?? 0
      ),
      "Pitching management updated successfully."
    );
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
        href={"/play-gm/franchise/" + params.id + "/lineups"}
        className="gm-button gm-management-switch"
      >
        Lineup Management
      </Link>

      <div className="gm-management-heading">
        <p className="gm-eyebrow">
          {franchise.teamName} · {universe.season}
        </p>

        <h1 className="gm-management-title">
          Pitching Management
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Manage your starting rotation and bullpen assignments.
        </p>
      </div>

      <section className="gm-panel gm-management-panel">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-bold">
              Pitching Management Mode
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              Choose automatic selection or customized
              pitching assignments.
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
                  (configuration.pitchingManagement === mode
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
          ["Eligible Pitchers", String(pitchers.length)],
          ["Rotation Assigned", String(
            rotation.filter(id => eligibleIds.has(id)).length
          ) + "/5"],
          ["Bullpen Assigned", String(bullpen.length)],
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

      {pitchers.length < 5 && (
        <div className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-300">
          Your active roster has fewer than five eligible
          pitchers. Complete your roster before saving
          a starting rotation.
        </div>
      )}

      <section className="gm-panel gm-management-panel">
        <h2 className="text-xl font-bold">
          Starting Rotation
        </h2>

        <div className="mt-4 space-y-3">
          {rotation.map((playerId, index) => {
            const player = pitchers.find(
              entry => entry.id === playerId
            );

            return (
              <div
                key={index}
                className="gm-management-starter"
              >
                <span className="gm-management-order">
                  SP{index + 1}
                </span>

                <select
                  className={selectClass}
                  disabled={saving}
                  value={playerId}
                  onChange={event => editRotation(
                    index, Number(event.target.value)
                  )}
                >
                  <option value={0}>Select pitcher</option>

                  {playerId !== 0 && !player && (
                    <option value={playerId}>
                      Unavailable pitcher
                    </option>
                  )}

                  {pitchers.map(candidate => (
                    <option
                      key={candidate.id}
                      value={candidate.id}
                      disabled={rotation.some(
                        (id, row) =>
                          row !== index && id === candidate.id
                      )}
                    >
                      {candidate.name} ({candidate.position})
                    </option>
                  ))}
                </select>

                <span className="text-sm text-slate-400">
                  {player?.throws ?? "—"}
                </span>

                <button
                  disabled={saving || index === 0}
                  onClick={() => moveStarter(index, -1)}
                  className="gm-button gm-management-reorder"
                  aria-label="Move starter up"
                >
                  ↑
                </button>

                <button
                  disabled={saving || index === 4}
                  onClick={() => moveStarter(index, 1)}
                  className="gm-button gm-management-reorder"
                  aria-label="Move starter down"
                >
                  ↓
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-400">
            {rotationDirty
              ? "Unsaved rotation changes"
              : "Five unique eligible pitchers required."}
          </p>

          <button
            className={buttonClass}
            disabled={saving || !rotationReady}
            onClick={saveRotation}
          >
            Save Starting Rotation
          </button>
        </div>
      </section>

      <section className="gm-panel gm-management-panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">
            Bullpen Management
          </h2>

          <button
            className={buttonClass}
            disabled={
              saving ||
              rotationDirty ||
              !availableRelievers.some(player =>
                !bullpen.some(
                  entry => entry.playerId === player.id
                )
              )
            }
            onClick={addReliever}
          >
            Add Reliever
          </button>
        </div>

        {rotationDirty && (
          <p className="mt-3 text-sm text-amber-300">
            Save your rotation changes before editing
            and saving the bullpen.
          </p>
        )}

        {bullpen.length === 0 && (
          <p className="mt-4 text-sm text-slate-400">
            No customized bullpen assignments.
            Unassigned pitchers are selected automatically.
          </p>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="gm-table gm-management-table">
            <thead className="border-b border-slate-700 text-xs uppercase text-slate-400">
              <tr>
                <th className="p-3">Priority</th>
                <th className="p-3">Pitcher</th>
                <th className="p-3">Role</th>
                <th className="p-3">Reorder</th>
                <th className="p-3">Remove</th>
              </tr>
            </thead>

            <tbody>
              {bullpen.map((entry, index) => (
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
                      disabled={saving || rotationDirty}
                      value={entry.playerId}
                      onChange={event => editBullpen(index, {
                        playerId: Number(event.target.value),
                      })}
                    >
                      {!availableRelievers.some(
                        player => player.id === entry.playerId
                      ) && (
                        <option value={entry.playerId}>
                          Unavailable pitcher
                        </option>
                      )}

                      {availableRelievers.map(player => (
                        <option
                          key={player.id}
                          value={player.id}
                          disabled={bullpen.some(
                            (other, row) =>
                              row !== index &&
                              other.playerId === player.id
                          )}
                        >
                          {player.name} ({player.position})
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="p-3">
                    <select
                      className={selectClass}
                      disabled={saving || rotationDirty}
                      value={entry.role}
                      onChange={event => editBullpen(index, {
                        role: event.target.value as GMBullpenRole,
                      })}
                    >
                      {GM_BULLPEN_ROLES.map(role => (
                        <option
                          key={role}
                          value={role}
                          disabled={
                            role === "closer" &&
                            bullpen.some(
                              (other, row) =>
                                row !== index &&
                                other.role === "closer"
                            )
                          }
                        >
                          {roleLabels[role]}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="p-3">
                    <div className="flex gap-2">
                      <button
                        disabled={
                          saving || rotationDirty || index === 0
                        }
                        onClick={() => moveReliever(index, -1)}
                        className="gm-button gm-management-reorder"
                        aria-label="Increase bullpen priority"
                      >
                        ↑
                      </button>

                      <button
                        disabled={
                          saving ||
                          rotationDirty ||
                          index === bullpen.length - 1
                        }
                        onClick={() => moveReliever(index, 1)}
                        className="gm-button gm-management-reorder"
                        aria-label="Decrease bullpen priority"
                      >
                        ↓
                      </button>
                    </div>
                  </td>

                  <td className="p-3">
                    <button
                      disabled={saving || rotationDirty}
                      onClick={() => removeReliever(index)}
                      className="rounded bg-red-500/10 px-3 py-2 text-red-400 disabled:opacity-30"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-400">
            {bullpenDirty
              ? "Unsaved bullpen changes"
              : "One designated closer permitted."}
          </p>

          <button
            className={buttonClass}
            disabled={saving || !bullpenReady || rotationDirty}
            onClick={saveBullpen}
          >
            Save Bullpen Assignments
          </button>
        </div>
      </section>

      {error && (
        <div className="mt-5 rounded-lg bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {message && (
        <div className="mt-5 rounded-lg bg-green-500/10 p-4 text-sm text-green-400">
          {message}
        </div>
      )}

      <section className="gm-panel gm-management-panel">
        <h2 className="font-bold">Available Pitchers</h2>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {pitchers.map(player => (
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
                {player.position} · {player.throws}HP
              </span>
            </div>
          ))}
        </div>

        {pitchers.length === 0 && (
          <p className="mt-3 text-sm text-slate-400">
            No eligible active-roster pitchers.
          </p>
        )}
      </section>
    </main>
  );
}
