"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import {
  getFranchise,
} from "@/lib/play-gm/franchiseStorage";

import {
  evaluateContractExtensionEligibility,
} from "@/lib/play-gm/evaluateContractExtensionEligibility";

import {
  evaluateContractExtensionValue,
} from "@/lib/play-gm/evaluateContractExtensionValue";

import {
  getEarliestExtensionStartSeason,
} from "@/lib/play-gm/validateContractExtensionOffer";

import {
  saveFranchiseContractExtension,
  saveFranchiseExtensionCounteroffer,
} from "@/lib/play-gm/saveFranchiseContractExtension";

import {
  getContractExtensionCommitments,
} from "@/lib/play-gm/getContractExtensionCommitments";

type SavedFranchise = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

type ExtensionTab =
  | "players"
  | "negotiations"
  | "commitments";

export default function ContractExtensionsPage() {
  const params = useParams<{ id: string }>();

  const [franchise, setFranchise] =
    useState<SavedFranchise | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [tab, setTab] =
    useState<ExtensionTab>("players");

  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [years, setYears] = useState("3");
  const [salary, setSalary] = useState("5");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const saved = await getFranchise(params.id);

        if (cancelled) return;

        if (!saved?.universe) {
          throw new Error("Franchise universe not found.");
        }

        setFranchise(saved);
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

    load();

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const universe = franchise?.universe;

  const players = universe && franchise
    ? universe.players
        .filter(player =>
          player.organizationId === franchise.teamId &&
          player.onFortyMan
        )
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  const selected = players.find(
    player => player.id === selectedId
  );

  const valuation = universe && selected
    ? evaluateContractExtensionValue(
        universe,
        selected.id,
        null
      )
    : null;

  const eligibility = universe && franchise && selected
    ? evaluateContractExtensionEligibility(
        universe,
        franchise.teamId,
        selected.id
      )
    : null;

  const startSeason = universe && selected
    ? getEarliestExtensionStartSeason(
        universe,
        selected.id
      )
    : null;

  const offers = universe && franchise
    ? (universe.contractExtensionOffers ?? [])
        .filter(offer =>
          offer.teamId === franchise.teamId
        )
        .slice()
        .reverse()
    : [];

  const commitments = universe && franchise
    ? getContractExtensionCommitments(
        universe,
        franchise.teamId
      )
    : [];

  function choosePlayer(playerId: number) {
    if (!universe || busy) return;

    const value = evaluateContractExtensionValue(
      universe,
      playerId,
      null
    );

    setSelectedId(playerId);
    setYears(String(value.recommendedYears));
    setSalary(String(
      value.recommendedAnnualSalaryMillions
    ));
    setError("");
    setMessage("");
  }

  async function submitOffer() {
    if (
      !franchise ||
      !universe ||
      !selected ||
      startSeason === null ||
      busy
    ) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const saved = await saveFranchiseContractExtension(
        franchise.id,
        {
          playerId: selected.id,
          teamId: franchise.teamId,
          startSeason,
          years: Number(years),
          annualSalaryMillions: Number(salary),
        },
        null,
        franchise.revision ?? 0
      );

      setFranchise(saved);

      const offer =
        saved.universe?.contractExtensionOffers?.at(-1);

      setMessage(
        "Extension offer " +
        (offer?.status ?? "recorded") +
        "."
      );

      setTab("negotiations");
      setSelectedId(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit extension."
      );
    } finally {
      setBusy(false);
    }
  }

  async function resolveOffer(
    offerId: string,
    action: "accept" | "withdraw"
  ) {
    if (!franchise || busy) return;

    if (
      action === "accept" &&
      !window.confirm(
        "Accept these guaranteed contract terms?"
      )
    ) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const saved =
        await saveFranchiseExtensionCounteroffer(
          franchise.id,
          offerId,
          action,
          franchise.revision ?? 0
        );

      setFranchise(saved);

      setMessage(
        action === "accept"
          ? "Contract extension accepted."
          : "Negotiation withdrawn."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to resolve counteroffer."
      );
    } finally {
      setBusy(false);
    }
  }

  const money = (value: number) =>
    "$" + value.toFixed(3) + "M";

  const panel =
    "gm-panel gm-contract-panel p-5";

  const button =
    "gm-button gm-button-primary disabled:opacity-50";

  const input =
    "gm-contract-input w-full";

  return (
    <main className="gm-content gm-contract-screen">
      <div className="gm-contract-container">

        <Link
          href={"/play-gm/franchise/" + params.id}
          className="gm-button gm-contract-back"
        >
          ← Headquarters
        </Link>

        <p className="gm-eyebrow mt-6">
          {franchise?.teamName} · Baseball Operations
        </p>
        <h1 className="gm-heading gm-contract-title">
          Contract Extensions
        </h1>

        <p className="mt-2 text-slate-400">
          Negotiate long-term agreements and manage future extension commitments.
        </p>

        {loading && (
          <p className="mt-6">Loading franchise...</p>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-red-500/40 bg-red-950/40 p-4 text-red-300">
            {error}
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-lg border border-green-500/40 bg-green-950/40 p-4 text-green-300">
            {message}
          </div>
        )}

        {!loading && universe && franchise && (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className={panel}>
                <p className="text-sm text-slate-400">
                  Recorded MLB Payroll
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {money(
                    universe.teams.find(
                      team => team.id === franchise.teamId
                    )?.payrollMillions ?? 0
                  )}
                </p>
              </div>

              <div className={panel}>
                <p className="text-sm text-slate-400">
                  Pending Counteroffers
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {offers.filter(
                    offer => offer.status === "countered"
                  ).length}
                </p>
              </div>

              <div className={panel}>
                <p className="text-sm text-slate-400">
                  Future Extension Commitments
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {money(commitments.reduce(
                    (total, entry) =>
                      total + entry.committedMillions,
                    0
                  ))}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              {([
                ["players", "Eligible Players"],
                ["negotiations", "Negotiations"],
                ["commitments", "Future Commitments"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={
                    "gm-contract-tab " +
                    (tab === id
                      ? "gm-contract-tab-active"
                      : "")
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "players" && (
              <div className="gm-extension-workspace mt-6">
                <section className={panel}>
                  <h2 className="text-xl font-bold">
                    Organization Players
                  </h2>

                  <input
                    className={input + " mt-4"}
                    placeholder="Search players..."
                    value={search}
                    onChange={event =>
                      setSearch(event.target.value)
                    }
                  />

                  <div className="gm-contract-player-list gm-scroll mt-4">
                    {players.filter(player =>
                      player.name.toLowerCase().includes(
                        search.toLowerCase()
                      )
                    ).map(player => {
                      const result =
                        evaluateContractExtensionEligibility(
                          universe,
                          franchise.teamId,
                          player.id
                        );

                      return (
                        <button
                          key={player.id}
                          disabled={busy}
                          onClick={() =>
                            choosePlayer(player.id)
                          }
                          className={
                            "gm-contract-player w-full text-left " +
                            (selectedId === player.id
                              ? "gm-contract-player-selected"
                              : "")
                          }
                        >
                          <div className="flex justify-between gap-3">
                            <span className="font-semibold">
                              {player.name}
                            </span>
                            <span className="text-sm text-slate-400">
                              {player.position}
                            </span>
                          </div>

                          <div className="mt-1 text-xs text-slate-400">
                            Age {player.age ?? "Unknown"}
                            {" | "}
                            {player.salaryMillions === null
                              ? "Salary unknown"
                              : money(player.salaryMillions)}
                          </div>

                          <div className={
                            "mt-1 text-xs " +
                            (result.eligible
                              ? "text-green-400"
                              : "text-amber-400")
                          }>
                            {result.eligible
                              ? "Extension eligible"
                              : result.reason}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className={panel}>
                  <h2 className="text-xl font-bold">
                    Extension Offer
                  </h2>

                  {!selected && (
                    <p className="mt-4 text-slate-400">
                      Select a player to begin negotiations.
                    </p>
                  )}

                  {selected && valuation && (
                    <div className="mt-4 space-y-4">
                      <div>
                        <h3 className="text-2xl font-bold">
                          <Link
                            href={`/play-gm/franchise/${params.id}/players/${selected.id}`}
                            className="gm-contract-profile"
                          >
                            {selected.name}
                          </Link>
                        </h3>
                        <p className="text-sm text-slate-400">
                          {selected.position} — Age {selected.age ?? "Unknown"}
                        </p>
                      </div>

                      <div className="gm-contract-inset p-4">
                        <p className="font-semibold">
                          Estimated Contract Demand
                        </p>
                        <p className="mt-2 text-xl gm-team-accent">
                          {valuation.recommendedYears} years /{" "}
                          {money(valuation.recommendedTotalMillions)}
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          {money(
                            valuation.recommendedAnnualSalaryMillions
                          )} annually
                        </p>
                        <p className="mt-2 text-xs text-amber-400">
                          Salary-based estimate. WAR projections
                          are not connected to this screen yet.
                        </p>
                      </div>

                      <div className="text-sm">
                        Extension begins:{" "}
                        <strong>{startSeason}</strong>
                      </div>

                      <label className="block text-sm">
                        Guaranteed Years
                        <input
                          className={input + " mt-1"}
                          type="number"
                          min="1"
                          max="15"
                          step="1"
                          value={years}
                          onChange={event =>
                            setYears(event.target.value)
                          }
                        />
                      </label>

                      <label className="block text-sm">
                        Annual Salary ($ Millions)
                        <input
                          className={input + " mt-1"}
                          type="number"
                          min="0.8"
                          step="0.001"
                          value={salary}
                          onChange={event =>
                            setSalary(event.target.value)
                          }
                        />
                      </label>

                      <div className="gm-contract-value p-4">
                        <p className="text-sm text-slate-400">
                          Total Guaranteed Value
                        </p>
                        <p className="mt-1 text-2xl font-bold">
                          {money(
                            Number(years) * Number(salary)
                          )}
                        </p>
                      </div>

                      {!eligibility?.eligible && (
                        <p className="text-sm text-amber-400">
                          {eligibility?.reason}
                        </p>
                      )}

                      <button
                        className={button}
                        disabled={
                          busy || !eligibility?.eligible
                        }
                        onClick={submitOffer}
                      >
                        {busy
                          ? "Processing..."
                          : "Submit Extension Offer"}
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}

            {tab === "negotiations" && (
              <section className={panel + " mt-6"}>
                <h2 className="text-xl font-bold">
                  Extension Negotiations
                </h2>

                {offers.length === 0 && (
                  <p className="mt-4 text-slate-400">
                    No extension negotiations yet.
                  </p>
                )}

                <div className="mt-4 space-y-3">
                  {offers.map(offer => (
                    <div
                      key={offer.id}
                      className="gm-contract-inset p-4"
                    >
                      <div className="flex flex-wrap justify-between gap-3">
                        <h3 className="font-bold">
                          {universe.players.find(
                            player => player.id === offer.playerId
                          )?.name ?? "Player " + offer.playerId}
                        </h3>

                        <span className={
                          "text-sm font-semibold capitalize " +
                          (offer.status === "accepted"
                            ? "text-green-400"
                            : offer.status === "countered"
                              ? "text-amber-400"
                              : "text-slate-400")
                        }>
                          {offer.status}
                        </span>
                      </div>

                      <p className="mt-2 text-sm text-slate-300">
                        {offer.years} years /{" "}
                        {money(
                          offer.years *
                          offer.annualSalaryMillions
                        )}
                        {" | "}
                        Begins {offer.startSeason}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        Offered {offer.offeredDate}
                      </p>

                      {offer.status === "countered" &&
                        offer.counteroffer && (
                          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-950/20 p-4">
                            <p className="font-semibold text-amber-300">
                              Player Counteroffer
                            </p>

                            <p className="mt-2">
                              {offer.counteroffer.years} years /{" "}
                              {money(
                                offer.counteroffer.years *
                                offer.counteroffer.annualSalaryMillions
                              )}
                            </p>

                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                className={button}
                                disabled={busy}
                                onClick={() =>
                                  resolveOffer(offer.id, "accept")
                                }
                              >
                                Accept Counteroffer
                              </button>

                              <button
                                className="gm-button"
                                disabled={busy}
                                onClick={() =>
                                  resolveOffer(offer.id, "withdraw")
                                }
                              >
                                Withdraw
                              </button>
                            </div>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {tab === "commitments" && (
              <section className={panel + " mt-6"}>
                <h2 className="text-xl font-bold">
                  Future Extension Payroll
                </h2>

                <p className="mt-2 text-sm text-slate-400">
                  Accepted extension obligations only.
                  Existing contracts are not included.
                </p>

                {commitments.length === 0 ? (
                  <p className="mt-5 text-slate-400">
                    No future extension commitments.
                  </p>
                ) : (
                  <div className="mt-5 overflow-x-auto">
                    <table className="gm-table gm-contract-table w-full text-left text-sm">
                      <thead className="border-b border-slate-700 text-slate-400">
                        <tr>
                          <th className="p-3">Season</th>
                          <th className="p-3">Players</th>
                          <th className="p-3">Committed Payroll</th>
                        </tr>
                      </thead>

                      <tbody>
                        {commitments.map(entry => (
                          <tr
                            key={entry.season}
                            className="border-b border-slate-800"
                          >
                            <td className="p-3">
                              {entry.season}
                            </td>
                            <td className="p-3">
                              {entry.playerCount}
                            </td>
                            <td className="p-3 font-semibold">
                              {money(entry.committedMillions)}
                            </td>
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
      </div>
    </main>
  );
}
