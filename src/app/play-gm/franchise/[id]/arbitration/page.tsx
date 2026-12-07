"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { persistMinorLeagueOptions } from "@/lib/play-gm/persistMinorLeagueOptions";
import { loadArbitrationContractControls } from "@/lib/play-gm/loadArbitrationContractControls";
import { evaluateArbitrationTenderEligibility } from "@/lib/play-gm/evaluateArbitrationTenderEligibility";
import { resolveContractOption } from "@/lib/play-gm/resolveContractOption";
import { loadContractPayrollConfirmations } from "@/lib/play-gm/loadContractPayrollConfirmations";
import { getFranchise } from "@/lib/play-gm/franchiseStorage";
import { updateFranchiseUniverse } from "@/lib/play-gm/updateFranchiseUniverse";
import { recordArbitrationTenderDecision } from "@/lib/play-gm/recordArbitrationTenderDecision";
import { scheduleArbitrationHearing } from "@/lib/play-gm/scheduleArbitrationHearing";
import { negotiateArbitrationSalary } from "@/lib/play-gm/negotiateArbitrationSalary";
import { loadPlayerWarProjections } from "@/lib/play-gm/loadPlayerWarProjections";

type SavedFranchise = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

export default function ArbitrationPage() {
  const params = useParams<{ id: string }>();

  const [franchise, setFranchise] =
    useState<SavedFranchise | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [offers, setOffers] = useState<Record<string, string>>({});

  async function handleOption(
    playerId: number,
    decision: "exercise" | "decline"
  ) {
    if (!franchise?.universe || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const updated = await updateFranchiseUniverse(
        franchise.id,
        current => {
          const player = current.players.find(
            entry => entry.id === playerId
          );

          if (player?.contractOption?.optionType !== "club") {
            throw new Error("Only club-controlled options can be decided directly.");
          }

          if (!loadContractPayrollConfirmations(current).has(playerId)) {
            throw new Error("Contract payroll requires review.");
          }

          return resolveContractOption(
            current,
            franchise.teamId,
            playerId,
            decision
          );
        },
        franchise.revision ?? 0
      );

      setFranchise(updated);
      setMessage(
        decision === "exercise"
          ? "Contract option exercised."
          : "Contract option declined."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Option decision failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDecision(
    playerId: number,
    decision: "tender" | "non-tender"
  ) {
    if (!franchise?.universe || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const projections = await loadPlayerWarProjections(
        franchise.universe.season
      );

      const projection = projections.get(playerId);

      if (!projection) {
        throw new Error("Player WAR projection unavailable.");
      }

      const updated = await updateFranchiseUniverse(
        franchise.id,
        current => {
          const controls = loadArbitrationContractControls(current);

          return recordArbitrationTenderDecision(
            current,
            franchise.teamId,
            playerId,
            decision,
            controls.get(playerId) ?? "unknown",
            projection.projectedWar
          );
        },
        franchise.revision ?? 0
      );

      setFranchise(updated);
      setMessage(
        decision === "tender"
          ? "Contract tender recorded."
          : "Non-tender recorded. Final processing pending."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Decision failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleHearing(recordId: string) {
    if (!franchise?.universe || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const updated = await updateFranchiseUniverse(
        franchise.id,
        current => scheduleArbitrationHearing(
          current,
          franchise.teamId,
          recordId
        ),
        franchise.revision ?? 0
      );

      setFranchise(updated);
      setMessage("Arbitration hearing requested.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Hearing request failed."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSalaryOffer(recordId: string) {
    if (!franchise?.universe || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const amount = Number(offers[recordId]);

      const updated = await updateFranchiseUniverse(
        franchise.id,
        current => negotiateArbitrationSalary(
          current,
          franchise.teamId,
          recordId,
          amount
        ),
        franchise.revision ?? 0
      );

      setFranchise(updated);

      const record = updated.universe?.arbitrationRecords?.find(
        entry => entry.id === recordId
      );

      setMessage(
        record?.status === "settled"
          ? "Salary agreement reached. Financial processing pending."
          : "Salary offer submitted. Negotiations remain open."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Negotiation failed."
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    persistMinorLeagueOptions(params.id)
      .then(save => {
        if (cancelled) return;

        if (!save?.universe) {
          setError("Franchise not found.");
          return;
        }

        setFranchise(save);
      })
      .catch(err => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load arbitration information."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  if (loading) {
    return <div className="p-8">Loading arbitration...</div>;
  }

  if (!franchise?.universe) {
    return <div className="p-8">{error || "Franchise unavailable."}</div>;
  }

  const universe = franchise.universe;
  const controls = loadArbitrationContractControls(universe);

  const optionPlayers = universe.players.filter(
    player =>
      player.organizationId === franchise.teamId &&
      player.contractOption
  );

  const records = (universe.arbitrationRecords ?? [])
    .filter(record =>
      record.teamId === franchise.teamId &&
      record.season === universe.season
    );

  const players = universe.players
    .filter(player =>
      player.organizationId === franchise.teamId &&
      (
        controls.get(player.id) === "renewable" ||
        records.some(record => record.playerId === player.id)
      )
    )
    .sort((a, b) =>
      (b.salaryMillions ?? 0) - (a.salaryMillions ?? 0)
    );

  const pending = players.filter(player =>
    !records.some(record => record.playerId === player.id) &&
    evaluateArbitrationTenderEligibility(
      universe,
      franchise.teamId,
      player.id,
      controls.get(player.id) ?? "unknown"
    ).eligible
  ).length;

  return (
    <main className="gm-content gm-contract-screen space-y-6">
      <Link
        href={`/play-gm/franchise/${params.id}`}
        className="gm-button gm-contract-back"
      >
        ← Headquarters
      </Link>

      <div>
        <p className="gm-eyebrow">
          {franchise.teamName} · Baseball Operations
        </p>
        <h1 className="gm-heading gm-contract-title">
          Arbitration Center
        </h1>
        <p className="mt-2 text-slate-400">
          Manage arbitration decisions, salary negotiations and contract options.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Arbitration Players", players.length],
          ["Pending Decisions", pending],
          ["Recorded Decisions", records.length],
        ].map(([label, value]) => (
          <div
            key={label}
            className="gm-panel gm-contract-panel p-5"
          >
            <p className="text-sm text-slate-400">{label}</p>
            <p className="mt-2 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-300">
          {error}
        </p>
      )}

      {message && (
        <p className="rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-green-300">
          {message}
        </p>
      )}

      <section className="gm-panel gm-contract-panel p-5">
        <div className="gm-contract-section-header">
          <h2 className="gm-section-heading">Arbitration Candidates</h2>
          <p className="gm-muted text-sm">
            Review service time, salary demands and tender decisions.
          </p>
        </div>
        <div className="gm-contract-table-scroll">
        <table className="gm-table gm-contract-table w-full text-left text-sm">
          <thead className="border-b border-slate-700 text-slate-400">
            <tr>
              {[
                "Player",
                "Position",
                "Service Time",
                "Current Salary",
                "Arbitration Status",
                "Agreed Salary",
                "Projected Salary",
                "Player Request",
                "Actions",
              ].map(label => (
                <th key={label} className="p-4">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map(player => {
              const record = records.find(
                entry => entry.playerId === player.id
              );

              const days =
                player.assignmentRights?.majorLeagueServiceDays;

              const service = days == null
                ? "Unknown"
                : Math.floor(days / 172) + "." +
                  String(days % 172).padStart(3, "0");

              const eligibility =
                evaluateArbitrationTenderEligibility(
                  universe,
                  franchise.teamId,
                  player.id,
                  controls.get(player.id) ?? "unknown"
                );

              return (
                <tr
                  key={player.id}
                  className="border-b border-slate-800"
                >
                  <td className="p-4 font-semibold">
                    <Link
                      href={`/play-gm/franchise/${params.id}/players/${player.id}`}
                      className="gm-contract-profile"
                    >
                      {player.name}
                    </Link>
                  </td>
                  <td className="p-4">{player.position}</td>
                  <td className="p-4">{service}</td>
                  <td className="p-4">
                    {player.salaryMillions == null
                      ? "Unknown"
                      : "$" + player.salaryMillions.toFixed(2) + "M"}
                  </td>
                  <td className="p-4 capitalize">
                    {record
                      ? record.status.replaceAll("-", " ")
                      : eligibility.eligible
                        ? "Awaiting Decision"
                        : eligibility.reason}
                  </td>
                  <td className="p-4">
                    {record?.agreedSalaryMillions == null
                      ? "—"
                      : "$" + record.agreedSalaryMillions.toFixed(2) + "M"}
                  </td>
                  <td className="p-4">
                    {record?.projectedSalaryMillions == null
                      ? "—"
                      : "$" + record.projectedSalaryMillions.toFixed(2) + "M"}
                  </td>

                  <td className="p-4">
                    {record?.playerRequestMillions == null
                      ? "—"
                      : "$" + record.playerRequestMillions.toFixed(2) + "M"}
                  </td>

                  <td className="p-4">
                    {!record && eligibility.eligible && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={busy}
                          onClick={() => handleDecision(player.id, "tender")}
                          className="gm-button gm-button-primary disabled:opacity-50"
                        >
                          Tender
                        </button>

                        <button
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(
                              "Record a non-tender decision for " + player.name + "?"
                            )) {
                              handleDecision(player.id, "non-tender");
                            }
                          }}
                          className="rounded-lg border border-red-500/50 px-3 py-2 text-red-300 disabled:opacity-50"
                        >
                          Non-Tender
                        </button>
                      </div>
                    )}

                    {record && (
                      record.status === "tendered" ||
                      record.status === "negotiating"
                    ) && (
                      <div className="flex min-w-48 gap-2">
                        <input
                          type="number"
                          min="0.78"
                          step="0.01"
                          placeholder="Salary ($M)"
                          value={offers[record.id] ?? ""}
                          onChange={event => setOffers(previous => ({
                            ...previous,
                            [record.id]: event.target.value,
                          }))}
                          className="gm-contract-input w-28"
                        />

                        <button
                          disabled={busy || !offers[record.id]}
                          onClick={() => handleSalaryOffer(record.id)}
                          className="gm-button gm-button-primary disabled:opacity-50"
                        >
                          Offer
                        </button>

                        <button
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(
                              "Submit this arbitration case for a hearing?"
                            )) {
                              handleHearing(record.id);
                            }
                          }}
                          className="gm-button disabled:opacity-50"
                        >
                          Hearing
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>

        {players.length === 0 && (
          <p className="p-6 text-slate-400">
            No confirmed arbitration candidates are available.
          </p>
        )}
      </section>

      <section className="gm-panel gm-contract-panel space-y-4 p-5">
        <h2 className="text-xl font-bold">Contract Options</h2>

        {optionPlayers.length === 0 && (
          <p className="text-sm text-slate-400">
            No contract options are currently recorded.
          </p>
        )}

        {optionPlayers.map(player => {
          const option = player.contractOption!;

          const actionable =
            option.status === "pending" &&
            option.optionYear === universe.season &&
            option.optionType === "club" &&
            option.buyoutMillions === 0 &&
            player.contractTerms?.endSeason === universe.season - 1 &&
            loadContractPayrollConfirmations(universe).has(player.id);

          return (
            <div
              key={player.id}
              className="gm-contract-inset flex flex-wrap items-center justify-between gap-4 p-4"
            >
              <div>
                <Link
                  href={`/play-gm/franchise/${params.id}/players/${player.id}`}
                  className="gm-contract-profile font-semibold"
                >
                  {player.name}
                </Link>

                <p className="mt-1 text-sm capitalize text-slate-400">
                  {option.optionYear} · {option.optionType} option ·
                  {option.optionSalaryMillions == null
                    ? " Unknown salary"
                    : " $" + option.optionSalaryMillions.toFixed(2) + "M"}
                </p>

                <p className="mt-1 text-sm capitalize gm-team-accent">
                  {option.status}
                </p>
              </div>

              {actionable ? (
                <div className="flex gap-2">
                  {(["exercise", "decline"] as const).map(decision => (
                    <button
                      key={decision}
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(
                          decision + " option for " + player.name + "?"
                        )) {
                          handleOption(player.id, decision);
                        }
                      }}
                      className={
                        "rounded-lg px-3 py-2 capitalize disabled:opacity-50 " +
                        (decision === "exercise"
                          ? "gm-button gm-button-primary"
                          : "border border-red-500/50 text-red-300")
                      }
                    >
                      {decision}
                    </button>
                  ))}
                </div>
              ) : option.status === "pending" ? (
                <p className="text-sm text-slate-400">
                  {option.optionYear > universe.season
                    ? "Future decision"
                    : "Player decision or contract review required"}
                </p>
              ) : null}
            </div>
          );
        })}
      </section>

      <p className="text-xs text-slate-400">
        Eligibility uses sourced contract and service-time information.
        Unconfirmed contracts are excluded from arbitration decisions.
      </p>
    </main>
  );
}
