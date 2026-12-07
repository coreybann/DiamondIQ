"use client";

import { completeHumanOutrightAssignment } from "@/lib/play-gm/completeHumanOutrightAssignment";

import { submitWaiverClaim } from "@/lib/play-gm/submitWaiverClaim";
import { validateWaiverClaim } from "@/lib/play-gm/validateWaiverClaim";

import { designatePlayerForAssignment } from "@/lib/play-gm/designatePlayerForAssignment";
import { placeDFAPlayerOnWaivers } from "@/lib/play-gm/placeDFAPlayerOnWaivers";

import { updateFranchiseUniverse } from "@/lib/play-gm/updateFranchiseUniverse";
import { evaluateDFAReleaseEligibility } from "@/lib/play-gm/evaluateDFAReleaseEligibility";
import { prepareDFAReleaseRecovery, canRecoverDFARelease } from "@/lib/play-gm/prepareDFAReleaseRecovery";
import { placeDFAPlayerOnReleaseWaivers } from "@/lib/play-gm/placeDFAPlayerOnReleaseWaivers";
import { calculateWaiverDeadline } from "@/lib/play-gm/calculateWaiverDeadline";
import { validateReleaseWaiverClaim } from "@/lib/play-gm/validateReleaseWaiverClaim";
import { submitReleaseWaiverClaim } from "@/lib/play-gm/submitReleaseWaiverClaim";


import { selectMinorLeagueContract } from "@/lib/play-gm/selectMinorLeagueContract";
import { activateRosterPlayer } from "@/lib/play-gm/activateRosterPlayer";
import { assignPlayerToMinorLeagues } from "@/lib/play-gm/assignPlayerToMinorLeagues";
import { evaluateSeasonalRosterActivation } from "@/lib/play-gm/evaluateSeasonalRosterActivation";
import { evaluateMinorLeagueOptionEligibility } from "@/lib/play-gm/evaluateMinorLeagueOptionEligibility";
import { getSeasonalRosterLimits } from "@/lib/play-gm/getSeasonalRosterLimits";
import { getMLBSeasonCalendar } from "@/lib/mlbSeasonCalendar";
import { getCalendarReferenceSeason } from "@/lib/play-gm/getCalendarReferenceSeason";

import { persistMinorLeagueOptions } from "@/lib/play-gm/persistMinorLeagueOptions";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { refreshFranchiseSalaries } from "@/lib/play-gm/refreshFranchiseSalaries";
import { loadMinorLeagueMigrationPreview } from "@/lib/play-gm/loadMinorLeagueMigrationPreview";
import { applyMinorLeagueMigration } from "@/lib/play-gm/applyMinorLeagueMigration";
import type { FranchiseMinorLeagueMigrationPreview } from "@/lib/play-gm/loadMinorLeagueMigrationPreview";
import {
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

export default function FranchiseRosterPage() {
  const params = useParams<{ id: string }>();
  const [franchise, setFranchise] = useState<FranchiseSave | null>(null);
  const [loading, setLoading] = useState(true);
  const [rosterMoveBusy, setRosterMoveBusy] = useState(false);
  const [rosterMoveMessage, setRosterMoveMessage] = useState("");
  const [rosterMoveError, setRosterMoveError] = useState(false);

  const activeRosterCount =
    franchise?.universe?.players.filter(
      player =>
        player.organizationId === franchise.teamId &&
        player.onActiveRoster
    ).length ?? 0;

  const activePitcherCount =
    franchise?.universe?.players.filter(
      player =>
        player.organizationId === franchise.teamId &&
        player.onActiveRoster &&
        ["P", "SP", "RP", "CP", "LHP", "RHP"].includes(
          player.position.trim().toUpperCase()
        )
    ).length ?? 0;

  async function handleRosterMove(
    playerId: number,
    action: "activate" | "option" | "select-contract"
  ) {
    if (!franchise?.universe || rosterMoveBusy) return;

    setRosterMoveBusy(true);
    setRosterMoveMessage("");
    setRosterMoveError(false);

    try {
      const calendar = action === "activate"
        ? await getMLBSeasonCalendar(
            getCalendarReferenceSeason(
              franchise.universe.currentDate
            )
          )
        : null;

      const saved = await updateFranchiseUniverse(
        franchise.id,
        universe => {
          if (action === "select-contract") {
            return selectMinorLeagueContract(
              universe,
              franchise.teamId,
              playerId
            );
          }

          if (action === "activate" && calendar) {
            const eligibility =
              evaluateSeasonalRosterActivation(
                universe,
                franchise.teamId,
                playerId,
                calendar.firstDate,
                calendar.lastDate
              );

            if (!eligibility.eligible) {
              throw new Error(eligibility.reason);
            }

            const limits = getSeasonalRosterLimits(
              universe.currentDate,
              calendar.firstDate,
              calendar.lastDate
            );

            return activateRosterPlayer(
              universe,
              franchise.teamId,
              playerId,
              limits.activeRosterLimit
            );
          }

          if (action === "option") {
            const eligibility =
              evaluateMinorLeagueOptionEligibility(
                universe,
                franchise.teamId,
                playerId
              );

            if (!eligibility.eligible) {
              throw new Error(eligibility.reason);
            }

            return assignPlayerToMinorLeagues(
              universe,
              franchise.teamId,
              playerId,
              { optionAvailable: true }
            );
          }

          throw new Error("Invalid roster transaction.");
        },
        franchise.revision ?? 0
      );

      setFranchise(saved);
      setRosterMoveMessage(
        action === "activate"
          ? "Player activated successfully."
          : "Player optioned successfully."
      );
    } catch (error) {
      setRosterMoveError(true);
      setRosterMoveMessage(
        error instanceof Error
          ? error.message
          : "Roster transaction failed."
      );
    } finally {
      setRosterMoveBusy(false);
    }
  }

  const [error, setError] = useState("");
  const [waiverBusy, setWaiverBusy] = useState(false);
  const [waiverMessage, setWaiverMessage] = useState("");
  const [waiverError, setWaiverError] = useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [migrationPreview, setMigrationPreview] =
    useState<FranchiseMinorLeagueMigrationPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [applyingMigration, setApplyingMigration] = useState(false);
  const [migrationMessage, setMigrationMessage] = useState("");
  const [rosterView, setRosterView] = useState<
    "40-man" | "minor-league" | "all"
   | "active">("40-man");

  async function handleOutrightAssignment(
    recordId: string,
    playerName: string
  ) {
    if (
      !franchise?.universe ||
      waiverBusy ||
      refreshing ||
      applyingMigration ||
      previewLoading
    ) return;

    if (!window.confirm(
      `Attempt to outright ${playerName} to the minor leagues? ` +
      "The player's assignment and free-agency rights will be respected."
    )) return;

    setWaiverBusy(true);
    setWaiverMessage("");
    setWaiverError(false);
    setMigrationPreview(null);

    try {
      const result = await completeHumanOutrightAssignment(
        franchise,
        recordId
      );

      setFranchise(result.franchise);

      switch (result.outcome) {
        case "outrighted":
          setWaiverMessage(
            `${playerName} assigned to the minor leagues.`
          );
          break;

        case "elected-free-agency":
          setWaiverMessage(
            `${playerName} elected free agency.`
          );
          break;

        case "consent-refused":
          setWaiverError(true);
          setWaiverMessage(
            `${playerName} refused the assignment. ` +
            "An alternative DFA resolution is required."
          );
          break;

        default:
          setWaiverError(true);
          setWaiverMessage(
            "Player assignment rights or contract obligations require review."
          );
      }
    } catch (err: unknown) {
      setWaiverError(true);
      setWaiverMessage(
        err instanceof Error
          ? err.message
          : "Unable to complete outright assignment."
      );
    } finally {
      setWaiverBusy(false);
    }
  }

  async function handleDFAAction(
    action: "designate" | "outright" | "claim",
    playerId: number,
    playerName: string,
    recordId?: string
  ) {
    if (
      !franchise?.universe ||
      waiverBusy ||
      refreshing ||
      applyingMigration ||
      previewLoading
    ) return;

    const confirmation = action === "designate"
      ? `Designate ${playerName} for assignment? This removes the player from your 40-man roster.`
        : action === "claim"
        ? `Submit an outright waiver claim for ${playerName}?`
        : `Place ${playerName} on outright waivers?`;

    if (!window.confirm(confirmation)) return;

    setWaiverBusy(true);
    setWaiverMessage("");
    setWaiverError(false);
    setMigrationPreview(null);

    try {
      const updated = await updateFranchiseUniverse(
        franchise.id,
        universe => {
          if (action === "designate") {
            return designatePlayerForAssignment(
              universe,
              franchise.teamId,
              playerId
            );
          }

          if (!recordId) {
            throw new Error("DFA record is required.");
          }

          if (action === "claim") {
            return submitWaiverClaim(
              universe,
              recordId,
              franchise.teamId
            ).universe;
          }

          return placeDFAPlayerOnWaivers(
            universe,
            franchise.teamId,
            recordId
          );
        },
        franchise.revision ?? 0
      );

      setFranchise(updated);

      setWaiverMessage(
        action === "designate"
          ? `${playerName} designated for assignment.`
            : action === "claim"
            ? `Outright waiver claim submitted for ${playerName}.`
            : `${playerName} placed on outright waivers.`
      );
    } catch (err: unknown) {
      setWaiverError(true);
      setWaiverMessage(
        err instanceof Error
          ? err.message
          : "Unable to complete DFA transaction."
      );
    } finally {
      setWaiverBusy(false);
    }
  }

  async function handleReleaseWaiverAction(
    action: "place" | "claim",
    recordId: string,
    playerName: string
  ) {
    if (
      !franchise?.universe ||
      waiverBusy ||
      refreshing ||
      applyingMigration ||
      previewLoading
    ) return;

    const confirmation = action === "place"
      ? `Place ${playerName} on release waivers?`
      : `Submit a release waiver claim for ${playerName}?`;

    if (!window.confirm(confirmation)) return;

    setWaiverBusy(true);
    setWaiverMessage("");
    setWaiverError(false);
    setMigrationPreview(null);

    try {
      const updated = await updateFranchiseUniverse(
        franchise.id,
        universe => {
          if (action === "place") {
            const deadline = calculateWaiverDeadline(
              universe.currentDate
            );

            const prepared = prepareDFAReleaseRecovery(
              universe,
              franchise.teamId,
              recordId
            );

            return placeDFAPlayerOnReleaseWaivers(
              prepared,
              franchise.teamId,
              recordId,
              deadline
            );
          }

          return submitReleaseWaiverClaim(
            universe,
            recordId,
            franchise.teamId
          );
        },
        franchise.revision ?? 0
      );

      setFranchise(updated);

      setWaiverMessage(
        action === "place"
          ? `${playerName} placed on release waivers.`
          : `Release waiver claim submitted for ${playerName}.`
      );
    } catch (err: unknown) {
      setWaiverError(true);
      setWaiverMessage(
        err instanceof Error
          ? err.message
          : "Unable to complete waiver transaction."
      );
    } finally {
      setWaiverBusy(false);
    }
  }

  async function handleMigrationPreview() {
    if (previewLoading || applyingMigration || refreshing || waiverBusy) return;

    setPreviewLoading(true);
    setPreviewError("");
    setMigrationMessage("");
    setMigrationPreview(null);

    try {
      const preview = await loadMinorLeagueMigrationPreview(params.id);
      setMigrationPreview(preview);
    } catch (err: unknown) {
      setPreviewError(
        err instanceof Error
          ? err.message
          : "Unable to preview minor-league players."
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleApplyMigration() {
    if (!migrationPreview || applyingMigration || previewLoading || refreshing || waiverBusy) {
      return;
    }

    const total = migrationPreview.eligiblePlayers.length;
    const teamCount = migrationPreview.eligiblePlayers.filter(
      (player) => player.organizationId === franchise?.teamId
    ).length;

    if (
      !window.confirm(
        `Add ${total} minor-league players across MLB, including ` +
        `${teamCount} to your organization? This updates your saved franchise.`
      )
    ) {
      return;
    }

    setApplyingMigration(true);
    setMigrationMessage("");
    setPreviewError("");

    try {
      const updated = await applyMinorLeagueMigration(
        params.id,
        migrationPreview.eligiblePlayers,
        migrationPreview.franchiseRevision
      );

      setFranchise(updated);
      setMigrationPreview(null);
      setMigrationMessage(
        `Migration successful. ${total} minor-league players added.`
      );
    } catch (err: unknown) {
      setMigrationPreview(null);
      setPreviewError(
        err instanceof Error
          ? err.message
          : "Unable to apply minor-league migration."
      );
    } finally {
      setApplyingMigration(false);
    }
  }

  async function handleSalaryRefresh() {
    if (refreshing || applyingMigration || previewLoading || waiverBusy) return;

    setMigrationPreview(null);
    setMigrationMessage("");

    setRefreshing(true);
    setRefreshMessage("");

    try {
      const updated = await refreshFranchiseSalaries(params.id);
      setFranchise(updated);
      setRefreshMessage("Salary information refreshed successfully.");
    } catch (err: unknown) {
      setRefreshMessage(
        err instanceof Error ? err.message : "Unable to refresh salaries."
      );
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let active = true;

    persistMinorLeagueOptions(params.id)
      .then((save) => {
        if (!active) return;
        if (!save) {
          setError("Franchise not found.");
        } else {
          setFranchise(save);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load roster."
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

  const team = franchise?.universe?.teams.find(
    (entry) => entry.id === franchise.teamId
  );

  const players = useMemo(() => {
    if (!franchise?.universe || !team) return [];

    const playerIds = new Set(team.playerIds);

    return franchise.universe.players
      .filter((player) => playerIds.has(player.id))
      .sort((a, b) =>
        a.position.localeCompare(b.position) ||
        a.name.localeCompare(b.name)
      );
  }, [franchise, team]);

  const releaseCandidates = franchise?.universe
    ? (franchise.universe.dfaRecords ?? [])
        .filter(record =>
          record.teamId === franchise.teamId &&
          (
            record.status === "pending" ||
            record.status === "cleared-waivers"
          )
        )
        .map(record => ({
          record,
          eligibility: evaluateDFAReleaseEligibility(
            franchise.universe!,
            franchise.teamId,
            record.id
          ),
          player: franchise.universe!.players.find(
            player => player.id === record.playerId
          ),
        }))
    : [];

  const releaseWaivers =
    franchise?.universe?.releaseWaiverRecords ?? [];

  const waiverControlsDisabled =
    waiverBusy ||
    refreshing ||
    applyingMigration ||
    previewLoading;

  const fortyManCount = players.filter(
    (player) => player.onFortyMan
  ).length;

  const minorLeagueCount = players.filter(
    (player) => !player.onFortyMan
  ).length;

  const displayedPlayers = players.filter((player) => {
    if (rosterView === "active") return player.onActiveRoster;
    if (rosterView === "40-man") return player.onFortyMan;
    if (rosterView === "minor-league") return !player.onFortyMan;
    return true;
  });

  // Match the simplified MLB payroll calculation:
  // only players on the 40-man roster are included.
  const salaryTotal = players
    .filter((player) => player.onFortyMan)
    .reduce(
      (total, player) => total + (player.salaryMillions ?? 0),
      0
    );

  return (
    <main className="gm-content gm-roster-screen">
      <div className="gm-roster-content">
        <Link
          href={`/play-gm/franchise/${params.id}`}
          className="gm-button gm-roster-back"
        >
          <ArrowLeft size={16} />
          Franchise Dashboard
        </Link>

        {loading && (
          <p className="mt-10 text-slate-400">Loading roster...</p>
        )}

        {!loading && error && (
          <p role="alert" className="mt-10 text-red-400">{error}</p>
        )}

        {!loading && franchise && !franchise.universe && (
          <p className="mt-10 text-amber-300">
            This franchise does not have saved roster data.
          </p>
        )}

        {!loading && franchise?.universe && !team && (
          <p className="mt-10 text-red-400">
            Your team could not be found in this franchise.
          </p>
        )}

        {!loading && franchise && team && (
          <>
            <p className="gm-eyebrow gm-team-accent mt-6">
              Play GM / Roster Management
            </p>

            <h1 className="gm-heading gm-roster-title">
              Roster Management
            </h1>

            <p className="gm-muted mt-2">
                {franchise.teamName} · Baseball Operations
              </p>

              <div className="gm-roster-metrics">
              {[
                ["Organization Players", players.length],
                ["40-Man Roster", `${fortyManCount}/40`],
                ["Active Roster", activeRosterCount],
                ["Minor League System", minorLeagueCount],
                ["Active Pitchers", activePitcherCount],
                ["Known 40-Man Salaries", `$${salaryTotal.toFixed(1)}M`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="gm-panel gm-roster-metric"
                >
                  <p className="text-sm text-slate-400">{label}</p>
                  <p className="gm-stat-value mt-2">{value}</p>
                </div>
              ))}
            </div>

            <div className="gm-panel gm-roster-overview">
              <h3 className="font-semibold text-white">
                MLB Active Roster
              </h3>
              <div className="mt-3 flex flex-wrap gap-6 text-sm text-slate-300">
                <span>Active Players: {activeRosterCount}</span>
                <span>Pitchers: {activePitcherCount}</span>
                <span>
                  Position Players: {
                    activeRosterCount - activePitcherCount
                  }
                </span>
              </div>
              {rosterMoveMessage && (
                <div
                  role="status"
                  className={`mt-3 text-sm ${
                    rosterMoveError
                      ? "text-red-400"
                      : "text-green-400"
                  }`}
                >
                  {rosterMoveMessage}
                </div>
              )}
            </div>

            <div className="gm-roster-tabs">
              {[
                { id: "active", label: `Active Roster (${activeRosterCount})` },
                { id: "40-man", label: `40-Man Roster (${fortyManCount})` },
                { id: "minor-league", label: `Minor League System (${minorLeagueCount})` },
                { id: "all", label: `Entire Organization (${players.length})` },
              ].map((view) => (
                <button
                  key={view.id}
                  type="button"
                  onClick={() =>
                    setRosterView(view.id as "active" | "40-man" | "minor-league" | "all")
                  }
                  aria-pressed={rosterView === view.id}
                  className={`gm-roster-tab ${
                    rosterView === view.id
                      ? "gm-roster-tab-active"
                      : "gm-roster-tab-inactive"
                  }`}
                >
                  {view.label}
                </button>
              ))}
            </div>

            <div className="gm-panel gm-roster-table-wrap">
              <table className="gm-table gm-roster-table">
                <thead className="border-b border-white/10 bg-white/5 text-slate-300">
                  <tr>
                    {["Player", "POS", "Age", "Roster Status", "Salary", "Contract", "Actions"].map(
                      (heading) => (
                        <th key={heading} className="gm-roster-column">
                          {heading}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {displayedPlayers.map((player) => (
                    <tr
                      key={player.id}
                      className="border-b border-white/5 hover:bg-white/5"
                    >
                      <td className="px-3 py-2 font-semibold">
                        <a
                          href={`/play-gm/franchise/${franchise.id}/players/${player.id}`}
                          className="gm-roster-player gm-player-link"
                          aria-label={`View ${player.name} profile`}
                        >
                          <img
                            src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${player.id}/headshot/silo/current`}
                            alt=""
                            loading="lazy"
                            onError={event => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          <span>{player.name}</span>
                        </a>
                      </td>
                      <td className="px-3 py-2">{player.position}</td>
                      <td className="px-3 py-2">{player.age ?? "—"}</td>
                      <td className="px-3 py-2 capitalize">
                        {player.rosterStatus.replaceAll("-", " ")}

                        {player.minorLeagueContract?.status === "active" && (
                          <div className="mt-1 space-y-1 text-xs text-blue-300">
                            <div>Minor League Contract</div>
                            <div>
                              MiLB: {player.minorLeagueContract.minorLeagueSalaryMillions.toFixed(3)}M
                            </div>
                            <div>
                              MLB if selected: {player.minorLeagueContract.majorLeagueSalaryMillions.toFixed(3)}M
                            </div>
                            <div>
                              Expires: {player.minorLeagueContract.endSeason}
                            </div>
                          </div>
                        )}
                        {player.onFortyMan && (
                          <div className="mt-1 text-xs text-slate-400">
                            Options: {
                              player.minorLeagueOptions
                                ?.remainingOptionYears ?? "Unknown"
                            }
                            {player.minorLeagueOptions?.source === "sourced"
                              ? " · Sourced"
                              : player.minorLeagueOptions?.source === "simulated"
                                ? " · Simulated"
                                : ""}

                            {player.minorLeagueOptions?.optionUsedThisSeason
                              ? " · Current year used"
                              : ""}
                            {player.minorLeagueOptions &&
                              player.minorLeagueOptions.source !== "unknown" && (
                                <div>
                                  Assignments: {
                                    player.minorLeagueOptions
                                      .optionalAssignmentsThisSeason
                                  }/5
                                </div>
                              )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {player.salaryMillions === null
                          ? "Unknown"
                          : `$${player.salaryMillions.toFixed(2)}M`}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {player.contractStatus}
                      </td>
                      <td className="px-3 py-2">
                        
                        {!player.onFortyMan &&
                          player.rosterStatus === "minor-league" &&
                          player.minorLeagueContract?.status === "active" && (
                            <button
                              type="button"
                              disabled={rosterMoveBusy || fortyManCount >= 40}
                              onClick={() => {
                                if (window.confirm(
                                  "Select this contract and add the player to the 40-man roster?"
                                )) {
                                  handleRosterMove(
                                    player.id, "select-contract"
                                  );
                                }
                              }}
                              className="mr-2 rounded border border-blue-700 px-2 py-1 text-xs text-blue-400 hover:bg-blue-950 disabled:opacity-50"
                            >
                              Select Contract
                            </button>
                          )}

                        {player.onFortyMan &&
                          !player.onActiveRoster &&
                          ["40-man", "minor-league"].includes(
                            player.rosterStatus
                          ) && (
                            <button
                              disabled={rosterMoveBusy}
                              onClick={() =>
                                handleRosterMove(
                                  player.id, "activate"
                                )
                              }
                              className="mr-2 rounded border border-green-700 px-2 py-1 text-xs text-green-400 hover:bg-green-950 disabled:opacity-50"
                            >
                              Activate
                            </button>
                          )}

                        {player.onFortyMan &&
                          player.onActiveRoster &&
                          player.rosterStatus === "active" && (
                            <button
                              disabled={rosterMoveBusy}
                              onClick={() =>
                                handleRosterMove(
                                  player.id, "option"
                                )
                              }
                              className="mr-2 rounded border border-amber-700 px-2 py-1 text-xs text-amber-400 hover:bg-amber-950 disabled:opacity-50"
                            >
                              Option to Minors
                            </button>
                          )}

                        {player.onFortyMan && (
                          <button
                            type="button"
                            disabled={waiverControlsDisabled}
                            onClick={() =>
                              handleDFAAction(
                                "designate",
                                player.id,
                                player.name
                              )
                            }
                            className="rounded-md border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-40"
                          >
                            DFA
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {displayedPlayers.length === 0 && (
                <p className="p-6 text-slate-400">
                  No players are currently assigned to this roster view.
                </p>
              )}
            </div>
          
            <details className="gm-panel gm-roster-details">
              <summary>Waivers &amp; Designated Players</summary>
              <div className="gm-roster-details-content">
<section className="gm-roster-waiver-content">
              <h2 className="text-lg font-bold">
                Release Waivers
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Manage release waiver placements, claims,
                and pending transactions.
              </p>

              {waiverMessage && (
                <p
                  role="status"
                  className={`mt-4 text-sm ${
                    waiverError ? "text-red-400" : "text-green-400"
                  }`}
                >
                  {waiverMessage}
                </p>
              )}

              <h3 className="mt-6 font-semibold">
                Your DFA Players
              </h3>

              {releaseCandidates.length === 0 && (
                <p className="mt-2 text-sm text-slate-400">
                  No players awaiting a release waiver decision.
                </p>
              )}

              {releaseCandidates.map(({ record, player, eligibility }) => {
                const name = player?.name ?? `Player ${record.playerId}`;

                const deadline = calculateWaiverDeadline(
                  franchise.currentDate
                );

                const hasTime =
                  deadline <= record.resolutionDeadline;

                return (
                  <div
                    key={record.id}
                    className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/10 p-4"
                  >
                    <div>
                      <p className="font-semibold">{name}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        DFA deadline: {record.resolutionDeadline}
                      </p>

                      {!eligibility.eligible && (
                        <p className="mt-1 text-xs text-amber-300">
                          {eligibility.reason}
                        </p>
                      )}

                      {!hasTime && (
                        <p className="mt-1 text-xs text-amber-300">
                          Insufficient time before DFA deadline.
                        </p>
                      )}

                      {eligibility.requiresFinancialReview && (
                        <p className="mt-1 text-xs text-amber-300">
                          Contract obligations require review.
                        </p>
                      )}
                    </div>

                    {record.status === "cleared-waivers" && (
                      <button
                        type="button"
                        disabled={
                          waiverControlsDisabled ||
                          franchise.currentDate > record.resolutionDeadline
                        }
                        onClick={() =>
                          handleOutrightAssignment(
                            record.id,
                            name
                          )
                        }
                        className="rounded-lg gm-button gm-button-primary  px-4 py-2 text-sm font-semibold  disabled:opacity-40"
                      >
                        Assign to Minor Leagues
                      </button>
                    )}

                    {record.status === "pending" && (
                      <button
                        type="button"
                        disabled={
                          waiverControlsDisabled ||
                          !hasTime
                        }
                        onClick={() =>
                          handleDFAAction(
                            "outright",
                            record.playerId,
                            name,
                            record.id
                          )
                        }
                        className="rounded-lg gm-button gm-button-primary  px-4 py-2 text-sm font-semibold  disabled:opacity-40"
                      >
                        Place on Outright Waivers
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={
                        waiverControlsDisabled ||
                        (!eligibility.eligible || !hasTime) &&
                        !canRecoverDFARelease(
                          franchise.universe!,
                          franchise.teamId,
                          record.id
                        )
                      }
                      onClick={() =>
                        handleReleaseWaiverAction(
                          "place", record.id, name
                        )
                      }
                      className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold hover:bg-red-600 disabled:opacity-40"
                    >
                      {canRecoverDFARelease(
                        franchise.universe!,
                        franchise.teamId,
                        record.id
                      )
                        ? "Release Waivers (DFA Recovery)"
                        : "Place on Release Waivers"}
                    </button>
                  </div>
                );
              })}

              <h3 className="mt-6 font-semibold">
                Your Players on Outright Waivers
              </h3>

              {(franchise.universe?.dfaRecords ?? [])
                .filter(record =>
                  record.teamId === franchise.teamId &&
                  record.status === "on-waivers"
                )
                .map(record => (
                  <div
                    key={record.id}
                    className="mt-3 rounded-lg border border-white/10 p-4"
                  >
                    <p className="font-semibold">
                      {franchise.universe?.players.find(
                        player => player.id === record.playerId
                      )?.name ?? `Player ${record.playerId}`}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      Claim deadline: {record.waiverDeadline}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      DFA deadline: {record.resolutionDeadline}
                    </p>
                  </div>
                ))}

              <h3 className="mt-6 font-semibold">
                Active League Outright Waivers
              </h3>

              {!(franchise.universe?.dfaRecords ?? []).some(
                record =>
                  record.status === "on-waivers" &&
                  record.teamId !== franchise.teamId
              ) && (
                <p className="mt-2 text-sm text-slate-400">
                  No players available on outright waivers.
                </p>
              )}

              {(franchise.universe?.dfaRecords ?? [])
                .filter(record =>
                  record.status === "on-waivers" &&
                  record.teamId !== franchise.teamId
                )
                .map(record => {
                  const universe = franchise.universe!;

                  const player = universe.players.find(
                    entry => entry.id === record.playerId
                  );

                  const origin = universe.teams.find(
                    entry => entry.id === record.teamId
                  );

                  const name =
                    player?.name ?? `Player ${record.playerId}`;

                  const eligibility = validateWaiverClaim(
                    universe,
                    record.id,
                    franchise.teamId
                  );

                  const pendingClaim =
                    (universe.waiverClaims ?? []).some(
                      claim =>
                        claim.dfaRecordId === record.id &&
                        claim.claimingTeamId === franchise.teamId &&
                        claim.status === "pending"
                    );

                  return (
                    <div
                      key={record.id}
                      className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/10 p-4"
                    >
                      <div>
                        <p className="font-semibold">{name}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {origin?.name ?? "Unknown organization"}
                          {" · "}
                          {player?.position ?? "Unknown position"}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Salary: {player?.salaryMillions == null
                            ? "Unknown"
                            : `$${player.salaryMillions.toFixed(2)}M`}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Claim deadline: {record.waiverDeadline}
                        </p>

                        {pendingClaim ? (
                          <p className="mt-1 text-xs text-green-400">
                            Your claim is pending.
                          </p>
                        ) : !eligibility.eligible && (
                          <p className="mt-1 text-xs text-amber-300">
                            {eligibility.reason}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={
                          waiverControlsDisabled ||
                          !eligibility.eligible
                        }
                        onClick={() =>
                          handleDFAAction(
                            "claim",
                            record.playerId,
                            name,
                            record.id
                          )
                        }
                        className="rounded-lg gm-button gm-button-primary  px-4 py-2 text-sm font-semibold  disabled:opacity-40"
                      >
                        {pendingClaim
                          ? "Claim Submitted"
                          : "Submit Claim"}
                      </button>
                    </div>
                  );
                })}

              <h3 className="mt-6 font-semibold">
                Active League Release Waivers
              </h3>

              {!releaseWaivers.some(record =>
                record.status !== "claimed" &&
                record.status !== "released"
              ) && (
                <p className="mt-2 text-sm text-slate-400">
                  No active release waiver transactions.
                </p>
              )}

              {releaseWaivers
                .filter(record =>
                  record.status !== "claimed" &&
                  record.status !== "released"
                )
                .map(record => {
                  const player = franchise.universe?.players.find(
                    player => player.id === record.playerId
                  );

                  const origin = franchise.universe?.teams.find(
                    team => team.id === record.originatingTeamId
                  );

                  const name =
                    player?.name ?? `Player ${record.playerId}`;

                  const claim = validateReleaseWaiverClaim(
                    franchise.universe!,
                    record.id,
                    franchise.teamId
                  );

                  const ownPlayer =
                    record.originatingTeamId === franchise.teamId;

                  return (
                    <div
                      key={record.id}
                      className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/10 p-4"
                    >
                      <div>
                        <p className="font-semibold">{name}</p>

                        <p className="mt-1 text-xs text-slate-400">
                          {origin?.name ?? "Unknown organization"}
                          {" · "}
                          {record.status.replaceAll("-", " ")}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          Claim deadline: {record.waiverDeadline}
                        </p>

                        {!ownPlayer && !claim.valid && (
                          <p className="mt-1 text-xs text-amber-300">
                            {claim.reason}
                          </p>
                        )}
                      </div>

                      {!ownPlayer &&
                        record.status === "on-release-waivers" && (
                          <button
                            type="button"
                            disabled={
                              waiverControlsDisabled ||
                              !claim.valid
                            }
                            onClick={() =>
                              handleReleaseWaiverAction(
                                "claim", record.id, name
                              )
                            }
                            className="rounded-lg gm-button gm-button-primary  px-4 py-2 text-sm font-semibold  disabled:opacity-40"
                          >
                            Submit Claim
                          </button>
                        )}
                    </div>
                  );
                })}
            </section>

            
              </div>
            </details>

            <details className="gm-panel gm-roster-details">
              <summary>Roster Data &amp; Maintenance</summary>
              <div className="gm-roster-details-content">
<div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleSalaryRefresh}
                disabled={refreshing}
                className="rounded-lg gm-button gm-button-primary  px-5 py-3 text-sm font-semibold text-white  disabled:cursor-not-allowed disabled:opacity-50"
              >
                {refreshing ? "Refreshing Salaries..." : "Refresh Missing Salaries"}
              </button>

              {refreshMessage && (
                <p role="status" className="text-sm text-slate-300">
                  {refreshMessage}
                </p>
              )}
            </div>

            <div className="gm-panel mt-4 p-5">
              <h2 className="text-lg font-bold">
                Minor League Roster Update
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Preview missing minor-league players from the November 14,
                2026 roster snapshot. This does not modify your franchise.
              </p>

              <button
                type="button"
                onClick={handleMigrationPreview}
                disabled={previewLoading || applyingMigration || refreshing}
                className="mt-4 rounded-lg gm-button gm-button-primary  px-5 py-3 text-sm font-semibold text-white  disabled:opacity-50"
              >
                {previewLoading
                  ? "Loading Minor League Players..."
                  : "Preview Minor League Players"}
              </button>

              {migrationMessage && (
                <p role="status" className="mt-4 text-sm text-green-400">
                  {migrationMessage}
                </p>
              )}

              {previewError && (
                <p role="alert" className="mt-4 text-sm text-red-400">
                  {previewError}
                </p>
              )}

              {migrationPreview && (
                <div role="status" className="mt-4 space-y-2 text-sm text-slate-300">
                  <p>
                    Potential players to add across MLB:
                    {" "}
                    <strong>{migrationPreview.eligiblePlayers.length}</strong>
                  </p>
                  <p>
                    Potential additions to your organization:
                    {" "}
                    <strong>
                      {migrationPreview.eligiblePlayers.filter(
                        (player) => player.organizationId === franchise.teamId
                      ).length}
                    </strong>
                  </p>
                  <p>
                    Existing players skipped:
                    {" "}
                    {migrationPreview.existingPlayersSkipped}
                  </p>
                  <p>
                    Transaction players skipped:
                    {" "}
                    {migrationPreview.transactionPlayersSkipped}
                  </p>
                  <p>
                    Unknown organizations skipped:
                    {" "}
                    {migrationPreview.missingOrganizationsSkipped}
                  </p>
                  <p className="text-amber-300">
                    Historical roster assignments remain unverified.
                    Applying will modify this franchise save.
                  </p>

                  <button
                    type="button"
                    onClick={handleApplyMigration}
                    disabled={
                      applyingMigration ||
                      previewLoading ||
                      refreshing ||
                      migrationPreview.eligiblePlayers.length === 0
                    }
                    className="mt-4 rounded-lg bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {applyingMigration
                      ? "Applying Minor League Players..."
                      : "Apply Minor League Players"}
                  </button>
                </div>
              )}
            </div>

            
              </div>
            </details>
          </>
        )}
      </div>
    </main>
  );
}
