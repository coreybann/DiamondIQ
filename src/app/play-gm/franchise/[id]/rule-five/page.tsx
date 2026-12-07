"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  getFranchise,
} from "@/lib/play-gm/franchiseStorage";

import {
  saveFranchiseRuleFiveAction,
  type GMRuleFiveHumanAction,
} from "@/lib/play-gm/saveFranchiseRuleFiveAction";

import {
  buildRuleFiveOrganizationPool,
} from "@/lib/play-gm/buildRuleFivePlayerPools";

import {
  isRuleFiveProtectionPeriodOpen,
} from "@/lib/play-gm/ruleFiveDraftCalendar";

import {
  getCurrentRuleFiveDraftPick,
} from "@/lib/play-gm/initializeRuleFiveDraft";

import {
  validateRuleFiveDraftSelection,
} from "@/lib/play-gm/validateRuleFiveDraftSelection";

type LoadedFranchise = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

const tabs = [
  "Overview",
  "Protection",
  "Draft Room",
  "Roster Obligations",
] as const;

type Tab = typeof tabs[number];

export default function RuleFivePage() {
  const params = useParams<{ id: string }>();

  const [franchise, setFranchise] =
    useState<LoadedFranchise | null>(null);

  const [tab, setTab] = useState<Tab>("Overview");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    getFranchise(params.id)
      .then(result => {
        if (cancelled) return;

        if (!result?.universe) {
          setError("Franchise universe not found.");
        } else {
          setFranchise(result);
        }
      })
      .catch(err => {
        if (!cancelled) setError(String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [params.id]);

  async function performAction(
    action: GMRuleFiveHumanAction,
    confirmation: string
  ) {
    if (!franchise || busy) return;
    if (!window.confirm(confirmation)) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await saveFranchiseRuleFiveAction(
        params.id,
        action,
        franchise.revision ?? 0
      );

      const updated = await getFranchise(params.id);

      if (!updated?.universe) {
        throw new Error("Updated franchise could not be loaded.");
      }

      setFranchise(updated);
      setMessage("Rule 5 action completed.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : String(err)
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="p-8">Loading Rule 5 Draft...</main>;
  }

  if (!franchise?.universe) {
    return (
      <main className="p-8">
        <p>{error || "Franchise unavailable."}</p>
        <Link href={"/play-gm/franchise/" + params.id}>
          Return to headquarters
        </Link>
      </main>
    );
  }

  const universe = franchise.universe;
  const teamId = franchise.teamId;
  const draft = universe.ruleFiveDraft;

  const playerName = (id: number | null) =>
    universe.players.find(
      player => player.id === id
    )?.name ?? "Unknown player";

  const teamName = (id: number) =>
    universe.teams.find(
      team => team.id === id
    )?.name ?? "Unknown organization";

  const fortyManCount = universe.players.filter(
    player =>
      player.organizationId === teamId &&
      player.onFortyMan
  ).length;

  const protectionOpen =
    isRuleFiveProtectionPeriodOpen(universe);

  const pool =
    buildRuleFiveOrganizationPool(universe, teamId);

  const currentPick =
    getCurrentRuleFiveDraftPick(universe);

  const humanOnClock =
    currentPick?.teamId === teamId;

  const selectedIds = new Set(
    (draft?.picks ?? [])
      .filter(pick => pick.status === "selected")
      .map(pick => pick.playerId)
  );

  const availablePlayers =
    (draft?.eligibilityRecords ?? [])
      .filter(record =>
        record.eligible &&
        !record.protected &&
        record.organizationId !== teamId &&
        !selectedIds.has(record.playerId)
      )
      .flatMap(record => {
        const player = universe.players.find(
          entry => entry.id === record.playerId
        );

        if (
          !player ||
          player.organizationId !== record.organizationId ||
          player.onFortyMan ||
          player.onActiveRoster ||
          player.rosterStatus !== "minor-league"
        ) return [];

        return [player];
      })
      .sort((a, b) =>
        (b.prospectProjectionScore ?? 0) -
        (a.prospectProjectionScore ?? 0) ||
        a.id - b.id
      );

  const obligations =
    (universe.ruleFiveRosterObligations ?? [])
      .filter(record =>
        record.currentOrganizationId === teamId ||
        record.originalOrganizationId === teamId
      );

  const panel =
    "gm-panel p-5";

  const button =
    "gm-button gm-button-primary";

  return (
    <main className="gm-content gm-rule-five-workspace space-y-6">
      <Link
        href={"/play-gm/franchise/" + params.id}
        className="gm-button"
      >
        Back to Headquarters
      </Link>

      <header>
        <p className="gm-eyebrow">
          {franchise.teamName} | {universe.currentDate}
        </p>
        <h1 className="gm-heading mt-2">
          Rule 5 Draft
        </h1>
        <p className="mt-2 text-slate-400">
          Protect prospects, acquire exposed players and
          manage Rule 5 roster obligations.
        </p>
      </header>

      <div className="gm-rule-five-metrics grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={panel}>
          <p className="text-sm text-slate-400">40-Man Roster</p>
          <p className="text-2xl font-bold">{fortyManCount}/40</p>
        </div>
        <div className={panel}>
          <p className="text-sm text-slate-400">Draft Status</p>
          <p className="text-xl font-bold capitalize">
            {draft?.status.replaceAll("-", " ") ?? "Not initialized"}
          </p>
        </div>
        <div className={panel}>
          <p className="text-sm text-slate-400">Exposed Prospects</p>
          <p className="text-2xl font-bold">
            {pool.exposedPlayers.length}
          </p>
        </div>
        <div className={panel}>
          <p className="text-sm text-slate-400">
            Roster Obligations
          </p>
          <p className="text-2xl font-bold">
            {obligations.length}
          </p>
        </div>
      </div>

      <nav className="flex flex-wrap gap-2">
        {tabs.map(item => (
          <button
            key={item}
            onClick={() => setTab(item)}
            className={
              "gm-acquisition-tab " +
              (tab === item ? "is-active" : "")
            }
          >
            {item}
          </button>
        ))}
      </nav>

      {error && (
        <p className="rounded-lg bg-red-950 p-4 text-red-300">
          {error}
        </p>
      )}

      {message && (
        <p className="rounded-lg bg-green-950 p-4 text-green-300">
          {message}
        </p>
      )}

      {tab === "Overview" && (
        <section className={panel}>
          <h2 className="gm-section-heading">Draft Calendar</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-slate-400">Protection Deadline</p>
              <p>{draft?.protectionDeadline ?? "Not scheduled"}</p>
            </div>
            <div>
              <p className="text-slate-400">Draft Date</p>
              <p>{draft?.draftDate ?? "Not scheduled"}</p>
            </div>
            <div>
              <p className="text-slate-400">On the Clock</p>
              <p>
                {currentPick
                  ? teamName(currentPick.teamId)
                  : "No active selection"}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Selection Fee</p>
              <p>$100,000</p>
            </div>
          </div>

          <p className="mt-5 text-sm text-slate-400">
            Selected players must satisfy regular-season
            roster retention requirements, including a
            minimum of 90 active roster days.
          </p>
        </section>
      )}

      {tab === "Protection" && (
        <section className={panel}>
          <h2 className="gm-section-heading">Protect Eligible Players</h2>
          <p className="mt-2 text-sm text-slate-400">
            {protectionOpen
              ? "The protection period is open."
              : "The protection period is closed."}
          </p>

          <div className="mt-4 space-y-3">
            {pool.exposedPlayers.map(record => (
              <div
                key={record.playerId}
                className="gm-acquisition-row"
              >
                <div>
                  <Link
                    href={"/play-gm/franchise/" + params.id +
                      "/players/" + record.playerId}
                    className="gm-acquisition-player"
                  >
                    {playerName(record.playerId)}
                  </Link>
                  <p className="text-sm text-slate-400">
                    Professional seasons: {record.completedProfessionalSeasons}
                  </p>
                </div>
                <button
                  className={button}
                  disabled={
                    busy ||
                    !protectionOpen ||
                    fortyManCount >= 40
                  }
                  onClick={() => performAction(
                    {
                      type: "protect",
                      playerId: record.playerId,
                    },
                    "Add this player to your 40-man roster?"
                  )}
                >
                  Protect
                </button>
              </div>
            ))}

            {pool.exposedPlayers.length === 0 && (
              <p className="text-slate-400">
                No confirmed eligible exposed players.
              </p>
            )}
          </div>

          <h3 className="mt-6 font-bold">Protected Players</h3>
          <div className="mt-3 space-y-2 text-sm text-slate-300">
            {pool.protectedPlayers.map(record => (
              <p key={record.playerId}>
                {playerName(record.playerId)}
              </p>
            ))}
          </div>

          <p className="mt-5 text-sm text-slate-400">
            Unknown professional service:
            {" "}{pool.unknownServicePlayers.length} players.
            These players are excluded from confirmed eligibility.
          </p>
        </section>
      )}

      {tab === "Draft Room" && (
        <>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="gm-section-heading">Available Players</h2>
                <p className="mt-1 text-sm text-slate-400">
                  {universe.ruleFiveDraft?.status === "completed"
                    ? "The Rule 5 Draft is complete."
                    : humanOnClock
                      ? "Your organization is on the clock."
                      : "Awaiting your organization's selection."}
                </p>
              </div>

              <button
                className={button}
                disabled={busy || !humanOnClock}
                onClick={() => performAction(
                  { type: "pass" },
                  "Pass and withdraw from remaining draft rounds?"
                )}
              >
                Pass
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {availablePlayers.map(player => {
                const validation =
                  validateRuleFiveDraftSelection(
                    universe,
                    teamId,
                    player.id
                  );

                return (
                  <div
                    key={player.id}
                    className="gm-acquisition-row"
                  >
                    <div>
                      <Link
                        href={"/play-gm/franchise/" + params.id +
                          "/players/" + player.id}
                        className="gm-acquisition-player"
                      >
                        {player.name}
                      </Link>
                      <p className="text-sm text-slate-400">
                        {player.position} | Age {player.age ?? "Unknown"}
                        {" | "}{teamName(player.organizationId!)}
                      </p>
                      <p className="text-xs text-slate-400">
                        Projection: {player.prospectProjectionScore ?? "Unknown"}
                      </p>
                    </div>

                    <button
                      className={button}
                      disabled={
                        busy ||
                        !humanOnClock ||
                        !validation.valid
                      }
                      onClick={() => performAction(
                        {
                          type: "select",
                          playerId: player.id,
                        },
                        "Select " + player.name + " in the Rule 5 Draft?"
                      )}
                    >
                      Select
                    </button>
                  </div>
                );
              })}

              {availablePlayers.length === 0 && (
                <p className="text-slate-400">
                  No confirmed available players.
                </p>
              )}
            </div>
          </section>

          <section className={panel}>
            <h2 className="gm-section-heading">Draft Order and Results</h2>

            <div className="mt-4 space-y-2">
              {(draft?.picks ?? []).map(pick => (
                <div
                  key={pick.id}
                  className="flex flex-wrap justify-between gap-2 border-b border-slate-700 py-2 text-sm"
                >
                  <span>
                    #{pick.selectionNumber} {teamName(pick.teamId)}
                  </span>
                  <span className="capitalize text-slate-300">
                    {pick.status === "selected"
                      ? playerName(pick.playerId)
                      : pick.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {tab === "Roster Obligations" && (
        <section className={panel}>
          <h2 className="gm-section-heading">Rule 5 Roster Obligations</h2>

          <div className="mt-4 space-y-4">
            {obligations.map(record => {
              const returnRecord =
                universe.dfaRecords?.find(entry =>
                  entry.playerId === record.playerId &&
                  entry.status === "cleared-waivers"
                );

              const canDecideReturn =
                record.status === "return-pending" &&
                record.originalOrganizationId === teamId &&
                !!returnRecord;

              return (
                <div
                  key={record.id}
                  className="gm-acquisition-selection p-4"
                >
                  <Link
                    href={"/play-gm/franchise/" + params.id +
                      "/players/" + record.playerId}
                    className="gm-acquisition-player"
                  >
                    {playerName(record.playerId)}
                  </Link>
                  <p className="gm-acquisition-status mt-1">
                    {record.status.replaceAll("-", " ")}
                  </p>
                  <p className="mt-2 text-sm text-slate-300">
                    Original: {teamName(record.originalOrganizationId)}
                  </p>
                  <p className="text-sm text-slate-300">
                    Current: {teamName(record.currentOrganizationId)}
                  </p>
                  <p className="text-sm text-slate-300">
                    Required season: {record.requiredRosterSeason}
                  </p>
                  <p className="text-sm text-slate-300">
                    Active days: {record.accumulatedActiveRosterDays}
                    {" / "}{record.requiredActiveRosterDays}
                  </p>
                  <div className="gm-acquisition-progress my-3">
                    <div style={{
                      width: Math.max(0, Math.min(
                        100,
                        record.accumulatedActiveRosterDays /
                        Math.max(1, record.requiredActiveRosterDays) * 100
                      )) + "%"
                    }} />
                  </div>
                  <p className="text-sm text-slate-300">
                    Injured list days: {record.accumulatedInjuredListDays}
                  </p>

                  {canDecideReturn && returnRecord && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() => performAction(
                          {
                            type: "return",
                            recordId: returnRecord.id,
                            accept: true,
                          },
                          "Accept this player's return for $50,000?"
                        )}
                      >
                        Accept Return
                      </button>
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() => performAction(
                          {
                            type: "return",
                            recordId: returnRecord.id,
                            accept: false,
                          },
                          "Decline this player's return?"
                        )}
                      >
                        Decline Return
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {obligations.length === 0 && (
              <p className="text-slate-400">
                No Rule 5 roster obligations.
              </p>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
