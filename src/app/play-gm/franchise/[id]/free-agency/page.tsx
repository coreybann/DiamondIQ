"use client";







import { persistFranchisePayrollRepair } from "@/lib/play-gm/persistFranchisePayrollRepair";


import { evaluateTeamBudget } from "@/lib/play-gm/evaluateTeamBudget";
import { persistTeamBudgets } from "@/lib/play-gm/persistTeamBudgets";
import { persistFreeAgentEligibilityRepair } from "@/lib/play-gm/persistFreeAgentEligibilityRepair";
import { saveFranchiseMinorLeagueSigning } from "@/lib/play-gm/saveFranchiseMinorLeagueSigning";
import { evaluateMinorLeagueContractDecision } from "@/lib/play-gm/evaluateMinorLeagueContractDecision";
import { submitContractOffer } from "@/lib/play-gm/submitContractOffer";
import type { GMContractOfferOption } from "@/lib/play-gm/contractOfferTypes";
import { withdrawContractOffer } from "@/lib/play-gm/withdrawContractOffer";
import { canSignFreeAgent } from "@/lib/play-gm/canSignFreeAgent";
import { updateFranchiseUniverse } from "@/lib/play-gm/updateFranchiseUniverse";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import {
  loadAIFreeAgentRankings,
  type AITeamFreeAgentRankings,
} from "@/lib/play-gm/loadAIFreeAgentRankings";
import {
  getFranchise,
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

export default function FreeAgencyMarketPage() {
  const params = useParams<{ id: string }>();
  const [franchise, setFranchise] = useState<FranchiseSave | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] =
    useState<number | null>(null);
  const [contractType, setContractType] =
    useState<"major" | "minor">("major");

  const [minorSalary, setMinorSalary] = useState("0.04");
  const [minorMajorSalary, setMinorMajorSalary] = useState("0.8");
  const [minorInvitation, setMinorInvitation] = useState(true);

  const [offerYears, setOfferYears] = useState("1");
  const [offerSalary, setOfferSalary] = useState("");
  const [optionType, setOptionType] = useState<
    "none" | GMContractOfferOption["optionType"]
  >("none");
  const [optionSalary, setOptionSalary] = useState("");
  const [offerBusy, setOfferBusy] = useState(false);
  const [offerError, setOfferError] = useState("");
  const [offerSuccess, setOfferSuccess] = useState("");

  const [status, setStatus] = useState("available");
  const [aiRankings, setAiRankings] = useState<AITeamFreeAgentRankings[]>([]);
  const [aiTeamId, setAiTeamId] = useState<number | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setFranchise(null);

    getFranchise(params.id)
      .then(async (save) => {
        if (!active) return;
        if (!save) {
          setError("Franchise save not found.");
        } else if (!save.universe) {
          setError("This franchise has no initialized MLB universe.");
        } else {
          await persistFreeAgentEligibilityRepair(save.id);
          if (!active) return;

          await persistFranchisePayrollRepair(save.id);
          if (!active) return;

          const result = await persistTeamBudgets(save.id);
          if (!active) return;

          setFranchise(result.franchise);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load free agency."
        );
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

    let active = true;
    setAiLoading(true);
    setAiError("");
    setAiRankings([]);
    setAiTeamId(null);

    loadAIFreeAgentRankings(franchise)
      .then((rankings) => {
        if (!active) return;
        setAiRankings(rankings);
        setAiTeamId(rankings[0]?.teamId ?? null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setAiError(
          err instanceof Error ? err.message : "Unable to load AI rankings."
        );
      })
      .finally(() => {
        if (active) setAiLoading(false);
      });

    return () => {
      active = false;
    };
  }, [franchise]);

  const selectedAIRankings = aiRankings.find(
    (team) => team.teamId === aiTeamId
  );

  const players = useMemo(() => {
    const universe = franchise?.universe;
    if (!universe) return [];

    const playerMap = new Map(
      universe.players.map((player) => [player.id, player])
    );

    return (universe.freeAgentCandidates ?? [])
      .map((candidate) => ({
        candidate,
        player: playerMap.get(candidate.playerId),
      }))
      .filter(({ candidate, player }) => {
        const query = search.toLowerCase().trim();
        const matchesSearch =
          candidate.name.toLowerCase().includes(query) ||
          (candidate.formerTeam ?? "").toLowerCase().includes(query);

        const matchesStatus =
          status === "all" || candidate.availability === status;

        return matchesSearch && matchesStatus;
      })
      .sort((a, b) =>
        a.candidate.name.localeCompare(b.candidate.name)
      );
  }, [franchise, search, status]);


  const selectedPlayer = franchise?.universe?.players.find(
    player => player.id === selectedPlayerId
  );


  const humanOffers = (
    franchise?.universe?.contractOffers ?? []
  ).filter(offer => offer.teamId === franchise?.teamId);

  async function handleWithdrawOffer(offerId: string) {
    if (!franchise?.universe || offerBusy) return;

    setOfferBusy(true);
    setOfferError("");
    setOfferSuccess("");

    try {
      const saved = await updateFranchiseUniverse(
        franchise.id,
        universe => withdrawContractOffer(
          universe,
          offerId,
          franchise.teamId
        ),
        franchise.revision ?? 0
      );

      setFranchise(saved);
      setOfferSuccess("Contract offer withdrawn.");
    } catch (err: unknown) {
      setOfferError(
        err instanceof Error
          ? err.message
          : "Unable to withdraw contract offer."
      );
    } finally {
      setOfferBusy(false);
    }
  }

  useEffect(() => {
    if (selectedPlayerId !== null) {
      document.getElementById("contract-negotiations")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
    }
  }, [selectedPlayerId]);

  async function handleMinorLeagueOffer() {
    if (
      !franchise?.universe ||
      !selectedPlayer ||
      offerBusy
    ) return;

    setOfferBusy(true);
    setOfferError("");
    setOfferSuccess("");

    try {
      const offer = {
        playerId: selectedPlayer.id,
        teamId: franchise.teamId,
        minorLeagueSalaryMillions: Number(minorSalary),
        majorLeagueSalaryMillions: Number(minorMajorSalary),
        nonRosterInvitation: minorInvitation,
      };

      const competingMajorLeagueOffer =
        (franchise.universe.contractOffers ?? []).some(
          existing => existing.playerId === selectedPlayer.id
        );

      const context = {
        minimumMajorLeagueSalaryMillions: 0.8,
        expectedMajorLeagueSalaryMillions:
          selectedPlayer.salaryMillions,
        competingMajorLeagueOffer,
      };

      const decision = evaluateMinorLeagueContractDecision(
        franchise.universe,
        offer,
        context
      );

      if (decision.decision !== "accept") {
        setOfferError(
          decision.decision === "negotiate"
            ? "Player requests improved terms. " + decision.reason
            : decision.reason
        );
        return;
      }

      const saved = await saveFranchiseMinorLeagueSigning(
        franchise.id,
        offer,
        context,
        franchise.revision ?? 0
      );

      setFranchise(saved);
      setOfferSuccess(
        selectedPlayer.name +
        " signed a minor league contract."
      );

      setSelectedPlayerId(null);
      setContractType("major");
      setMinorSalary("0.04");
      setMinorMajorSalary("0.8");
      setMinorInvitation(true);
    } catch (error) {
      setOfferError(
        error instanceof Error
          ? error.message
          : "Unable to complete minor league signing."
      );
    } finally {
      setOfferBusy(false);
    }
  }

  async function handleSubmitOffer() {
    if (!franchise?.universe ||
        selectedPlayerId === null ||
        offerBusy) return;

    setOfferBusy(true);
    setOfferError("");
    setOfferSuccess("");

    try {
      const years = Number(offerYears);
      const salary = Number(offerSalary);

      const option: GMContractOfferOption | undefined =
        optionType === "none"
          ? undefined
          : {
              optionType,
              optionSalaryMillions: Number(optionSalary),
            };

      if (!Number.isInteger(years) || years <= 0 ||
          !Number.isFinite(salary) || salary <= 0) {
        throw new Error("Enter valid contract years and annual salary.");
      }

      const saved = await updateFranchiseUniverse(
        franchise.id,
        universe => {
          const result = submitContractOffer(
            universe,
            selectedPlayerId,
            franchise.teamId,
            years,
            salary,
            option
          );

          return result.universe;
        },
        franchise.revision ?? 0
      );

      setFranchise(saved);
      setOfferSuccess(
        `Contract offer submitted to ${selectedPlayer?.name ?? "player"}.`
      );
      setSelectedPlayerId(null);
      setOfferYears("1");
      setOfferSalary("");
      setOptionType("none");
      setOptionSalary("");
    } catch (err: unknown) {
      setOfferError(
        err instanceof Error
          ? err.message
          : "Unable to submit contract offer."
      );
    } finally {
      setOfferBusy(false);
    }
  }

  return (
    <main className="gm-screen gm-fa-screen">
      <div className="gm-content gm-fa-content">
        <Link
          href={`/play-gm/franchise/${params.id}`}
          className="gm-button gm-fa-back"
        >
          <ArrowLeft size={16} />
          Headquarters
        </Link>

        <div className="gm-fa-heading">
          <p className="gm-eyebrow">
            {franchise?.teamName ?? "Play GM"} · Baseball Operations
          </p>
          <h1 className="gm-heading">Free Agency Center</h1>
        </div>

        <p className="mt-3 text-slate-400">
          Explore the market, negotiate contracts and manage your organization’s free agent offers.
        </p>

        {loading && (
          <p className="mt-8 text-slate-400">Loading free agents...</p>
        )}

        {!loading && error && (
          <p role="alert" className="mt-8 text-red-400">
            {error}
          </p>
        )}

        {!loading && franchise?.universe && (
          <>

            <div className="gm-fa-overview">
              {[
                {
                  label: "Market Candidates",
                  value: franchise.universe.freeAgentCandidates?.length ?? 0,
                },
                {
                  label: "Available Free Agents",
                  value: (franchise.universe.freeAgentCandidates ?? [])
                    .filter(candidate => candidate.availability === "available").length,
                },
                {
                  label: "Your Pending Offers",
                  value: humanOffers.filter(offer => offer.status === "pending").length,
                },
                {
                  label: "Your Accepted Offers",
                  value: humanOffers.filter(offer => offer.status === "accepted").length,
                },
              ].map(metric => (
                <div key={metric.label} className="gm-fa-metric">
                  <p className="gm-stat-label">{metric.label}</p>
                  <p className="gm-stat-value">{metric.value}</p>
                </div>
              ))}
            </div>

            <section className="gm-panel gm-fa-panel">
              <h2 className="gm-section-heading">Free Agent Market</h2>
              <p className="mt-2 text-sm text-slate-400">
                Browse available players and select Negotiate to prepare an offer.
              </p>
            <div className="gm-fa-filters">
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search players or former teams..."
                  className="gm-fa-input gm-fa-search"
                />
              </div>

              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="gm-fa-input"
              >
                <option value="all">All Statuses</option>
                <option value="available">Available</option>
                <option value="unresolved">Unresolved</option>
                <option value="reported-signed">Reported Signed</option>
                <option value="under-contract">Under Contract</option>
              </select>
            </div>

            <p className="mt-5 text-sm text-slate-400">
              Showing {players.length} of{" "}
              {franchise.universe.freeAgentCandidates?.length ?? 0} candidates
            </p>

            <div className="gm-fa-table-scroll gm-fa-market-table">
              <table className="gm-table gm-fa-table">
                <thead className="border-b border-white/10 bg-white/5 text-slate-300">
                  <tr>
                    <th className="px-5 py-4">Player</th>
                    <th className="px-5 py-4">Position</th>
                    <th className="px-5 py-4">Age</th>
                    <th className="px-5 py-4">Former Team</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map(({ candidate, player }) => (
                    <tr
                      key={candidate.playerId}
                      className="border-b border-white/5"
                    >
                      <td className="px-5 py-4 font-semibold">
                        {player ? (
                          <Link
                            className="gm-fa-player-link"
                            href={`/play-gm/franchise/${params.id}/players/${candidate.playerId}`}
                          >
                            {candidate.name}
                          </Link>
                        ) : candidate.name}
                      </td>
                      <td className="px-5 py-4 text-slate-300">
                        {player?.position ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-slate-300">
                        {player?.age ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-slate-300">
                        {candidate.formerTeam ?? "—"}
                      </td>
                      <td className="px-5 py-4 capitalize text-slate-300">
                        {candidate.availability.replaceAll("-", " ")}
                      </td>
                      <td className="px-5 py-4">
                        {canSignFreeAgent(
                          franchise.universe!,
                          candidate.playerId
                        ).eligible && (
                          <button
                            type="button"
                            disabled={offerBusy}
                            onClick={() => {
                              setSelectedPlayerId(candidate.playerId);
                              setOfferError("");
                              setOfferSuccess("");
                              setOfferYears("1");
                              setOfferSalary("");
                              setOptionType("none");
                              setOptionSalary("");
                            }}
                            className="gm-button gm-fa-negotiate"
                          >
                            Negotiate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {players.length === 0 && (
                <p className="p-8 text-center text-slate-400">
                  No free-agent candidates match your filters.
                </p>
              )}
            </div>


            </section>
            <section id="contract-negotiations" className="gm-panel gm-fa-panel">
              <h2 className="gm-section-heading">
                Contract Negotiations
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Select an available free agent below to submit
                a contract offer for your organization.
              </p>

              {offerError && (
                <p role="alert" className="mt-4 text-sm text-red-400">
                  {offerError}
                </p>
              )}

              {offerSuccess && (
                <p role="status" className="mt-4 text-sm text-emerald-400">
                  {offerSuccess}
                </p>
              )}

              {selectedPlayer && (
                <div className="mt-5 space-y-4">
                  <h3 className="text-lg font-semibold">
                    <Link
                      className="gm-fa-player-link"
                      href={`/play-gm/franchise/${params.id}/players/${selectedPlayer.id}`}
                    >
                      {selectedPlayer.name}
                    </Link>
                    {" — "}{selectedPlayer.position}
                  </h3>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={offerBusy}
                      onClick={() => {
                        setContractType("major");
                        setOfferError("");
                        setOfferSuccess("");
                      }}
                      className={
                        "rounded-lg px-4 py-2 text-sm font-semibold " +
                        (contractType === "major"
                          ? "gm-fa-tab-active"
                          : "gm-fa-tab")
                      }
                    >
                      Major League Contract
                    </button>

                    <button
                      type="button"
                      disabled={offerBusy}
                      onClick={() => {
                        setContractType("minor");
                        setOfferError("");
                        setOfferSuccess("");
                      }}
                      className={
                        "rounded-lg px-4 py-2 text-sm font-semibold " +
                        (contractType === "minor"
                          ? "gm-fa-tab-active"
                          : "gm-fa-tab")
                      }
                    >
                      Minor League Contract
                    </button>
                  </div>

                  {contractType === "minor" && (
                    <div className="space-y-4 rounded-xl border border-white/10 bg-black/10 p-5">
                      <p className="text-sm text-slate-300">
                        Offer a one-season minor league contract without
                        occupying a 40-man roster spot or adding guaranteed
                        MLB payroll.
                      </p>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="space-y-2 text-sm">
                          <span>Minor League Salary ($M)</span>
                          <input
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={minorSalary}
                            disabled={offerBusy}
                            onChange={e => setMinorSalary(e.target.value)}
                            className="gm-fa-input w-full"
                          />
                        </label>

                        <label className="space-y-2 text-sm">
                          <span>MLB Salary if Selected ($M)</span>
                          <input
                            type="number"
                            min="0.8"
                            step="0.01"
                            value={minorMajorSalary}
                            disabled={offerBusy}
                            onChange={e => setMinorMajorSalary(e.target.value)}
                            className="gm-fa-input w-full"
                          />
                        </label>
                      </div>

                      <label className="flex items-center gap-3 text-sm">
                        <input
                          type="checkbox"
                          checked={minorInvitation}
                          disabled={offerBusy}
                          onChange={e => setMinorInvitation(e.target.checked)}
                        />
                        Include non-roster spring training invitation
                      </label>

                      <button
                        type="button"
                        disabled={offerBusy}
                        onClick={handleMinorLeagueOffer}
                        className="gm-button gm-button-primary"
                      >
                        {offerBusy
                          ? "Submitting..."
                          : "Submit Minor League Offer"}
                      </button>

                      {offerError && (
                        <p className="text-sm text-red-400">
                          {offerError}
                        </p>
                      )}
                    </div>
                  )}

                  <div hidden={contractType !== "major"}>


                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm text-slate-300">
                      Guaranteed Contract Years
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={offerYears}
                        disabled={offerBusy}
                        onChange={event =>
                          setOfferYears(event.target.value)
                        }
                        className="gm-fa-input mt-2 w-full"
                      />
                    </label>

                    <label className="text-sm text-slate-300">
                      Annual Salary ($ Millions)
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={offerSalary}
                        disabled={offerBusy}
                        onChange={event =>
                          setOfferSalary(event.target.value)
                        }
                        className="gm-fa-input mt-2 w-full"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm text-slate-300">
                      Contract Option
                      <select
                        value={optionType}
                        disabled={offerBusy}
                        onChange={event => {
                          const value = event.target.value as
                            typeof optionType;

                          setOptionType(value);

                          if (value === "none") {
                            setOptionSalary("");
                          } else if (!optionSalary) {
                            setOptionSalary(offerSalary);
                          }
                        }}
                        className="gm-fa-input mt-2 w-full"
                      >
                        <option value="none">No Option</option>
                        <option value="player">Player Option</option>
                        <option value="club">Team Option</option>
                        <option value="mutual">Mutual Option</option>
                      </select>
                    </label>

                    {optionType !== "none" && (
                      <label className="text-sm text-slate-300">
                        Option Year Salary ($ Millions)
                        <input
                          type="number"
                          min="0.8"
                          max="100"
                          step="0.01"
                          value={optionSalary}
                          disabled={offerBusy}
                          onChange={event =>
                            setOptionSalary(event.target.value)
                          }
                          className="gm-fa-input mt-2 w-full"
                        />
                      </label>
                    )}
                  </div>

                  <p className="text-xs text-slate-400">
                    {optionType === "player"
                      ? "The player decides whether to exercise the additional year."
                      : optionType === "club"
                        ? "Your organization decides whether to exercise the additional year."
                        : optionType === "mutual"
                          ? "Both the player and organization must agree to exercise the additional year."
                          : "The contract contains guaranteed years only."}
                  </p>

                  <div className="grid gap-3 rounded-xl border border-white/10 bg-[#081321] p-4 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-slate-400">
                        Base Guaranteed Value
                      </p>
                      <p className="mt-1 text-lg font-bold">
                        ${(Number(offerYears) * Number(offerSalary)).toFixed(2)}M
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">
                        Maximum Contract Value
                      </p>
                      <p className="mt-1 text-lg font-bold">
                        ${(
                          Number(offerYears) * Number(offerSalary) +
                          (optionType === "none" ? 0 : Number(optionSalary))
                        ).toFixed(2)}M
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400">
                        Maximum Contract Length
                      </p>
                      <p className="mt-1 text-lg font-bold">
                        {Number(offerYears) +
                          (optionType === "none" ? 0 : 1)} years
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      disabled={offerBusy}
                      onClick={handleSubmitOffer}
                      className="gm-button gm-button-primary"
                    >
                      {offerBusy ? "Submitting..." : "Submit Contract Offer"}
                    </button>

                    <button
                      type="button"
                      disabled={offerBusy}
                      onClick={() => setSelectedPlayerId(null)}
                      className="gm-button"
                    >
                      Cancel
                    </button>
                  </div>
                  </div>
                </div>
              )}
            </section>

            {franchise.universe.teams
              .filter(team => team.id === franchise.teamId)
              .map(team => {
                const budget = evaluateTeamBudget(team);

                return (
                  <section
                    key={team.id}
                    className="gm-panel gm-fa-panel"
                  >
                    <h2 className="gm-section-heading">
                      Team Financial Overview
                    </h2>
                    <p className="mt-2 text-sm text-slate-400">
                      {team.name} — Simulated ownership budget
                    </p>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        {
                          label: "Current Payroll",
                          value: budget.currentPayrollMillions,
                          known: true,
                          note: budget.payrollKnown
                            ? "Recorded payroll"
                            : "Partial total — missing salaries",
                        },
                        {
                          label: "Ownership Target",
                          value: budget.targetPayrollMillions,
                          known: budget.ownershipBudgetKnown,
                          note: "Preferred payroll level",
                        },
                        {
                          label: "Flexible Payroll",
                          value: budget.flexiblePayrollMillions,
                          known: budget.ownershipBudgetKnown,
                          note: "Additional ownership flexibility",
                        },
                        {
                          label: "Exceptional Payroll",
                          value: budget.exceptionalPayrollMillions,
                          known: budget.ownershipBudgetKnown,
                          note: "Requires exceptional justification",
                        },
                        {
                          label: "Available Spending",
                          value: budget.availablePayrollMillions,
                          known: budget.payrollKnown && budget.ownershipBudgetKnown,
                          note: "Remaining room within target",
                        },
                        {
                          label: "Additional Flexible Spending",
                          value: Math.max(
                            0,
                            budget.flexibleSpendingMillions -
                              budget.availablePayrollMillions
                          ),
                          known: budget.payrollKnown && budget.ownershipBudgetKnown,
                          note: "Beyond normal spending target",
                        },
                      ].map(({ label, value, known, note }) => (
                        <div
                          key={label}
                          className="gm-fa-metric"
                        >
                          <p className="text-sm text-slate-400">
                            {label}
                          </p>
                          <p className={`mt-2 text-2xl font-bold ${
                            !known
                              ? "text-slate-500"
                              : label === "Current Payroll" && !budget.payrollKnown
                                ? "text-amber-400"
                                : label.includes("Spending")
                                  ? "text-emerald-400"
                                  : "text-white"
                          }`}>
                            {known
                              ? `$${value.toFixed(2)}M`
                              : "Unavailable"}
                          </p>
                          <p className="mt-2 text-xs text-slate-400">
                            {note}
                          </p>
                        </div>
                      ))}
                    </div>

                    {!budget.payrollKnown && (
                      <p className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-300">
                        Some player salaries are missing. Available spending
                        cannot be reliably calculated until payroll coverage
                        is resolved.
                      </p>
                    )}

                    <p className="mt-4 text-xs text-slate-500">
                      Ownership thresholds are simulated financial preferences,
                      not actual ownership budgets or league salary caps.
                      Additional spending approval logic is under development.
                    </p>
                  </section>
                );
              })}

            <details className="gm-panel gm-fa-panel">
              <summary className="gm-fa-summary">AI GM Target Preview</summary>




              <p className="mt-2 text-sm text-slate-400">
                See how other teams evaluate available free agents.
                These are simulated rankings, not contract offers.
              </p>

              {aiLoading && (
                <p className="mt-5 text-slate-400">Evaluating AI teams...</p>
              )}

              {aiError && (
                <p role="alert" className="mt-5 text-red-400">
                  {aiError}
                </p>
              )}

              {!aiLoading && !aiError && aiRankings.length > 0 && (
                <>
                  <select
                    aria-label="Select AI-controlled team"
                    value={aiTeamId ?? ""}
                    onChange={(event) => setAiTeamId(Number(event.target.value))}
                    className="gm-fa-input mt-5"
                  >
                    {aiRankings.map((team) => (
                      <option key={team.teamId} value={team.teamId}>
                        {team.teamName}
                      </option>
                    ))}
                  </select>

                  <div className="gm-fa-table-scroll">
                    <table className="gm-table gm-fa-table">
                      <thead className="border-b border-white/10 text-slate-300">
                        <tr>
                          <th className="py-3 pr-4">Rank</th>
                          <th className="py-3 pr-4">Player</th>
                          <th className="py-3 pr-4">Position</th>
                          <th className="py-3 pr-4">Fit</th>
                          <th className="py-3 pr-4">Projected WAR</th>
                          <th className="py-3">Estimated AAV</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(selectedAIRankings?.targets ?? []).slice(0, 10).map((target, index) => (
                          <tr key={target.playerId} className="border-b border-white/5">
                            <td className="py-3 pr-4">{index + 1}</td>
                            <td className="py-3 pr-4 font-semibold">
                              {target.playerName}
                            </td>
                            <td className="py-3 pr-4">{target.position}</td>
                            <td className="py-3 pr-4">
                              {target.fit.overallFitScore}/100
                            </td>
                            <td className="py-3 pr-4">
                              {target.valuation.projectedWar?.toFixed(1) ?? "—"}
                            </td>
                            <td className="py-3">
                              ${target.valuation.marketContract.aavMillions.toFixed(1)}M
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {selectedAIRankings?.targets.length === 0 && (
                      <p className="py-5 text-slate-400">
                        No eligible targets with historical WAR data.
                      </p>
                    )}
                  </div>
                </>
              )}
            </details>





            <section className="gm-panel gm-fa-panel">
              <h2 className="gm-section-heading">
                My Contract Offers
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Manage your organization's pending and historical offers.
              </p>

              {humanOffers.length === 0 ? (
                <p className="mt-5 text-sm text-slate-400">
                  No contract offers submitted.
                </p>
              ) : (
                <div className="gm-fa-table-scroll">
                  <table className="gm-table gm-fa-table">
                    <thead className="border-b border-white/10 text-slate-400">
                      <tr>
                        {[
                          "Player", "Years", "AAV",
                          "Base Value", "Option", "Submitted",
                          "Status", "Action"
                        ].map(label => (
                          <th key={label} className="px-3 py-3">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[...humanOffers].reverse().map(offer => (
                        <tr key={offer.id} className="border-b border-white/5">
                          <td className="px-3 py-4 font-semibold">
                            {franchise.universe?.players.find(
                              p => p.id === offer.playerId
                            )?.name ?? offer.playerId}
                          </td>
                          <td className="px-3 py-4">{offer.years}</td>
                          <td className="px-3 py-4">
                            ${offer.annualSalaryMillions.toFixed(2)}M
                          </td>
                          <td className="px-3 py-4">
                            ${offer.totalValueMillions.toFixed(2)}M
                          </td>
                          <td className="px-3 py-4">
                            {offer.option ? (
                              <div>
                                <p className="font-medium text-blue-300">
                                  {offer.option.optionType === "club"
                                    ? "Team Option"
                                    : offer.option.optionType === "player"
                                      ? "Player Option"
                                      : "Mutual Option"}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                  +1 year / ${offer.option.optionSalaryMillions.toFixed(2)}M
                                </p>
                              </div>
                            ) : (
                              <span className="text-slate-500">None</span>
                            )}
                          </td>
                          <td className="px-3 py-4">{offer.createdDate}</td>
                          <td className={`px-3 py-4 capitalize ${
                            offer.status === "accepted"
                              ? "text-emerald-400"
                              : offer.status === "pending"
                                ? "text-amber-400"
                                : "text-slate-400"
                          }`}>
                            {offer.status}
                          </td>
                          <td className="px-3 py-4">
                            {offer.status === "pending" && (
                              <button
                                type="button"
                                disabled={offerBusy}
                                onClick={() => handleWithdrawOffer(offer.id)}
                                className="rounded-lg border border-red-500/30 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                              >
                                Withdraw
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="gm-panel gm-fa-panel">
              <h2 className="gm-section-heading">
                League Free Agency Activity
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Live activity from your saved franchise universe.
                AI negotiations progress as the calendar advances.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                {[
                  {
                    label: "Pending AI Offers",
                    value: (franchise.universe?.contractOffers ?? [])
                      .filter(o =>
                        o.teamId !== franchise.teamId &&
                        o.status === "pending"
                      ).length,
                  },
                  {
                    label: "Your Pending Offers",
                    value: humanOffers.filter(
                      o => o.status === "pending"
                    ).length,
                  },
                  {
                    label: "Completed Signings",
                    value: (franchise.universe?.transactions ?? [])
                      .filter(t => t.type === "signing").length,
                  },
                ].map(item => (
                  <div key={item.label} className="gm-fa-metric">
                    <p className="text-sm text-slate-400">{item.label}</p>
                    <p className="mt-2 text-2xl font-bold">{item.value}</p>
                  </div>
                ))}
              </div>
            </section>

            <p className="mt-5 text-xs text-slate-500">
              Availability statuses reflect the saved simulation data.
              Unresolved players are not currently eligible for contract offers.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
