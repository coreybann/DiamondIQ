"use client";

import { useEffect, useState } from "react";
import {
  evaluateDFATradeEligibility,
} from "@/lib/play-gm/evaluateDFATradeEligibility";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowLeftRight } from "lucide-react";

import {
  getFranchise,
  type FranchiseSave,
} from "@/lib/play-gm/franchiseStorage";

import type {
  GMPlayer,
  GMUniverse,
} from "@/lib/play-gm/universeTypes";

import type {
  GMTradeProposal,
} from "@/lib/play-gm/tradeTypes";

import {
  evaluateTradePlayerValue,
  type GMTradePlayerValue,
} from "@/lib/play-gm/evaluateTradePlayerValue";

import {
  evaluateTradeEligibility,
} from "@/lib/play-gm/evaluateTradeEligibility";

import {
  evaluateTradeCalendar,
} from "@/lib/play-gm/evaluateTradeCalendar";

import {
  submitTradeProposal,
  acceptTradeNegotiation,
  withdrawTradeNegotiation,
  reviseTradeNegotiation,
} from "@/lib/play-gm/manageTradeNegotiation";

import {
  updateFranchiseUniverse,
} from "@/lib/play-gm/updateFranchiseUniverse";

import {
  loadPlayerWarProjections,
} from "@/lib/play-gm/loadPlayerWarProjections";

import {
  loadLeagueHistoricalWar,
} from "@/lib/play-gm/loadLeagueHistoricalWar";

const panel =
  "gm-panel gm-trade-panel";

const button =
  "gm-button gm-button-primary";

const input =
  "gm-game-input w-full";

function PlayerPicker({
  title,
  franchiseId,
  players,
  selected,
  onToggle,
  disabled,
}: {
  title: string;
  franchiseId: string;
  players: GMPlayer[];
  selected: number[];
  onToggle: (id: number) => void;
  disabled: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const filtered = players.filter(p => {
    const query = search.trim().toLowerCase();

    return (
      (
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.position.toLowerCase().includes(query)
      ) &&
      (
        filter === "all" ||
        (filter === "40-man" && p.onFortyMan) ||
        (filter === "minors" &&
          p.rosterStatus === "minor-league")
      )
    );
  });

  return (
    <section className={panel}>
      <h2 className="gm-section-heading">{title}</h2>

      <p className="mt-1 text-sm text-slate-400">
        {selected.length} players selected
      </p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <input
          className={input}
          placeholder="Search name or position"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <select
          className={input}
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          <option value="all">All players</option>
          <option value="40-man">40-man roster</option>
          <option value="minors">Minor leagues</option>
        </select>
      </div>

      <div className="gm-trade-player-scroll">
        <table className="gm-table gm-trade-table">
          <thead className="gm-trade-table-heading">
            <tr>
              <th className="p-2">Player</th>
              <th className="p-2">POS</th>
              <th className="p-2">Age</th>
              <th className="p-2">Salary</th>
              <th className="p-2"></th>
            </tr>
          </thead>

          <tbody>
            {filtered.map(p => (
              <tr
                key={p.id}
                className={
                  "gm-trade-player-row" +
                  (selected.includes(p.id) ? " is-selected" : "")
                }
              >
                <td className="p-2">
                  <Link
                    href={`/play-gm/franchise/${franchiseId}/players/${p.id}`}
                    className="gm-trade-player-link"
                  >
                    {p.name}
                  </Link>
                  <p className="text-xs capitalize text-slate-400">
                    {p.rosterStatus.replaceAll("-", " ")}
                  </p>
                </td>

                <td className="p-2">{p.position}</td>
                <td className="p-2">{p.age ?? "—"}</td>

                <td className="p-2 whitespace-nowrap">
                  {p.salaryMillions === null
                    ? "—"
                    : `$${p.salaryMillions.toFixed(2)}M`}
                </td>

                <td className="p-2">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onToggle(p.id)}
                    aria-pressed={selected.includes(p.id)}
                    className={
                      "gm-trade-toggle " +
                      (selected.includes(p.id)
                        ? "gm-trade-remove"
                        : "gm-trade-add")
                    }
                  >
                    {selected.includes(p.id)
                      ? "Remove"
                      : "Add"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!filtered.length && (
          <p className="py-6 text-center text-slate-400">
            No matching players.
          </p>
        )}
      </div>
    </section>
  );
}

export default function FranchiseTradesPage() {
  const params = useParams<{ id: string }>();

  const [franchise, setFranchise] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [partnerId, setPartnerId] = useState(0);
  const [outgoing, setOutgoing] = useState<number[]>([]);
  const [incoming, setIncoming] = useState<number[]>([]);
  const [revisionId, setRevisionId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setFranchise(null);
    setOutgoing([]);
    setIncoming([]);
    setRevisionId(null);

    getFranchise(params.id)
      .then(save => {
        if (!active) return;

        if (!save?.universe) {
          throw new Error("Franchise universe not found.");
        }

        setFranchise(save);

        const partner = save.universe.teams
          .filter(t => t.id !== save.teamId)
          .sort((a, b) => a.name.localeCompare(b.name))[0];

        setPartnerId(partner?.id ?? 0);
      })
      .catch(err => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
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

  const universe = franchise?.universe;
  const humanTeamId = franchise?.teamId ?? 0;

  const proposal: GMTradeProposal = {
    teamAId: humanTeamId,
    teamBId: partnerId,
    teamAPlayerIds: outgoing,
    teamBPlayerIds: incoming,
  };

  const eligibility =
    universe && partnerId
      ? evaluateTradeEligibility(universe, proposal)
      : null;

  const calendar = universe
    ? evaluateTradeCalendar(
        universe.currentDate,
        universe.season
      )
    : null;

  const negotiations =
    (universe?.tradeNegotiations ?? [])
      .filter(n => n.humanTeamId === humanTeamId)
      .slice()
      .reverse();

  const activeNegotiation = negotiations.find(n =>
    n.aiTeamId === partnerId &&
    ["accepted", "counteroffer"].includes(n.status)
  );

  const teams = (universe?.teams ?? [])
    .filter(t => t.id !== humanTeamId)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const partner = teams.find(t => t.id === partnerId);

  function availablePlayers(teamId: number) {
    return (universe?.players ?? [])
      .filter(p =>
        p.organizationId === teamId &&
        p.rosterStatus !== "free-agent" &&
        (
          p.rosterStatus !== "designated-for-assignment" ||
          (
            universe &&
            evaluateDFATradeEligibility(
              universe, p.id, teamId
            ).eligible
          )
        )
      )
      .slice()
      .sort((a, b) =>
        Number(b.onFortyMan) - Number(a.onFortyMan) ||
        a.name.localeCompare(b.name)
      );
  }

  function playerNames(ids: number[]) {
    return ids.map(id =>
      universe?.players.find(p => p.id === id)?.name ??
      `Player ${id}`
    ).join(", ");
  }

  async function saveAction(
    action: (current: GMUniverse) => GMUniverse,
    success: string
  ) {
    if (!franchise) return;

    const saved = await updateFranchiseUniverse(
      franchise.id,
      action,
      franchise.revision ?? 0
    );

    setFranchise(saved);
    setMessage(success);
  }

  async function handleSubmit() {
    if (!franchise?.universe || busy || !eligibility?.eligible) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const [projections, historical] = await Promise.all([
        loadPlayerWarProjections(franchise.universe.season),
        loadLeagueHistoricalWar(franchise.universe.season),
      ]);

      const valuations = new Map<number, GMTradePlayerValue>();

      for (const player of franchise.universe.players) {
        if (
          player.organizationId !== humanTeamId &&
          player.organizationId !== partnerId
        ) {
          continue;
        }

        const value = evaluateTradePlayerValue(
          player,
          projections,
          historical
        );

        valuations.set(player.id, value);
      }

      await saveAction(
        current => revisionId
          ? reviseTradeNegotiation(
              current,
              humanTeamId,
              revisionId,
              proposal,
              valuations
            )
          : submitTradeProposal(
              current,
              humanTeamId,
              proposal,
              valuations
            ),
        "Trade proposal submitted. Review the GM response below."
      );

      setRevisionId(null);
      setOutgoing([]);
      setIncoming([]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit trade."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleNegotiation(
    id: string,
    action: "accept" | "withdraw"
  ) {
    if (busy) return;

    if (
      action === "accept" &&
      !window.confirm("Complete this trade? Players will change organizations.")
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await saveAction(
        current => action === "accept"
          ? acceptTradeNegotiation(current, humanTeamId, id)
          : withdrawTradeNegotiation(current, humanTeamId, id),
        action === "accept"
          ? "Trade completed successfully."
          : "Trade negotiation withdrawn."
      );

      setOutgoing([]);
      setIncoming([]);
      setRevisionId(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process trade negotiation."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="gm-content gm-trade-screen">
      <div className="gm-trade-content">
        <Link
          href={`/play-gm/franchise/${params.id}`}
          className="gm-button"
        >
          <ArrowLeft size={16} />
          Headquarters
        </Link>

        <div className="mt-6 flex items-center gap-3">
          <ArrowLeftRight className="gm-trade-accent" size={32} />
          <h1 className="gm-trade-title">Trade Center</h1>
        </div>

        {loading && (
          <p className="mt-6 text-slate-400">
            Loading trade center...
          </p>
        )}

        {error && (
          <div role="alert" className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-300">
            {error}
          </div>
        )}

        {message && (
          <div role="status" className="mt-5 rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-green-300">
            {message}
          </div>
        )}

        {franchise && universe && (
          <>
            <p className="mt-2 text-slate-400">
              {franchise.teamName} · {universe.currentDate}
            </p>

            <section className={`${panel} mt-6`}>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-sm text-slate-400">Trade market</p>
                  <p className={
                    "mt-1 font-bold " +
                    (calendar?.tradesAllowed
                      ? "text-green-400"
                      : "text-red-400")
                  }>
                    {calendar?.tradesAllowed ? "Open" : "Closed"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-400">Trade deadline</p>
                  <p className="mt-1 font-bold">
                    {calendar?.tradeDeadline}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-400">Trade partner</p>
                  <select
                    className={`${input} mt-1`}
                    value={partnerId}
                    disabled={busy}
                    onChange={e => {
                      setPartnerId(Number(e.target.value));
                      setOutgoing([]);
                      setIncoming([]);
                      setRevisionId(null);
                    }}
                  >
                    {teams.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <div className="gm-panel gm-trade-matchup">
              <div className="gm-trade-team">
                <img
                  src={`https://www.mlbstatic.com/team-logos/${humanTeamId}.svg`}
                  alt=""
                  onError={event => {
                    event.currentTarget.style.display = "none";
                  }}
                />
                <div>
                  <p className="gm-eyebrow">Your Organization</p>
                  <h2>{franchise.teamName}</h2>
                  <p className="gm-muted">
                    {outgoing.length} selected
                  </p>
                </div>
              </div>

              <div className="gm-trade-exchange">
                <ArrowLeftRight size={32} />
                <span>TRADE NEGOTIATION</span>
              </div>

              <div className="gm-trade-team gm-trade-partner">
                {partner && (
                  <img
                    src={`https://www.mlbstatic.com/team-logos/${partner.id}.svg`}
                    alt=""
                    onError={event => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                )}
                <div>
                  <p className="gm-eyebrow">Trade Partner</p>
                  <h2>{partner?.name ?? "Select Team"}</h2>
                  <p className="gm-muted">
                    {incoming.length} selected
                  </p>
                </div>
              </div>
            </div>

            <div className="gm-trade-picker-grid">
              <PlayerPicker
                franchiseId={params.id}
                title={franchise.teamName}
                players={availablePlayers(humanTeamId)}
                selected={outgoing}
                disabled={busy || !calendar?.tradesAllowed}
                onToggle={id => setOutgoing(previous =>
                  previous.includes(id)
                    ? previous.filter(p => p !== id)
                    : [...previous, id]
                )}
              />

              <PlayerPicker
                franchiseId={params.id}
                key={partnerId}
                title={partner?.name ?? "Trade partner"}
                players={availablePlayers(partnerId)}
                selected={incoming}
                disabled={busy || !calendar?.tradesAllowed}
                onToggle={id => setIncoming(previous =>
                  previous.includes(id)
                    ? previous.filter(p => p !== id)
                    : [...previous, id]
                )}
              />
            </div>

            <section className={`${panel} mt-6`}>
              <h2 className="gm-section-heading">
                {revisionId ? "Revise Trade Proposal" : "Proposed Trade"}
              </h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="gm-trade-package">
                  <p className="font-semibold text-red-300">
                    You send
                  </p>
                  {outgoing.map(id => (
                    <p key={id} className="mt-2 text-sm">
                      {playerNames([id])}
                    </p>
                  ))}
                  {!outgoing.length && (
                    <p className="mt-2 text-sm text-slate-400">
                      No players selected.
                    </p>
                  )}
                </div>

                <div className="gm-trade-package">
                  <p className="font-semibold text-green-300">
                    You receive
                  </p>
                  {incoming.map(id => (
                    <p key={id} className="mt-2 text-sm">
                      {playerNames([id])}
                    </p>
                  ))}
                  {!incoming.length && (
                    <p className="mt-2 text-sm text-slate-400">
                      No players selected.
                    </p>
                  )}
                </div>
              </div>

              {eligibility?.teamAFortyManAfter !== null &&
                eligibility?.teamAFortyManAfter !== undefined && (
                <p className="mt-4 text-sm text-slate-400">
                  Projected 40-man rosters:
                  {" "}{franchise.teamAbbreviation}
                  {" "}{eligibility.teamAFortyManAfter}/40
                  {" · "}{partner?.abbreviation}
                  {" "}{eligibility.teamBFortyManAfter}/40
                </p>
              )}

              {outgoing.length > 0 &&
                incoming.length > 0 &&
                !eligibility?.eligible && (
                <p className="mt-3 text-sm text-amber-300">
                  {eligibility?.reasons.join(" ")}
                </p>
              )}

              {activeNegotiation && !revisionId && (
                <p className="mt-3 text-sm text-amber-300">
                  Review or revise your existing negotiation with this team.
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  className={button}
                  disabled={
                    busy ||
                    !eligibility?.eligible ||
                    (!!activeNegotiation && !revisionId)
                  }
                  onClick={handleSubmit}
                >
                  {busy
                    ? "Processing..."
                    : revisionId
                      ? "Submit Revised Offer"
                      : "Submit Trade Proposal"}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  className="gm-button"
                  onClick={() => {
                    setOutgoing([]);
                    setIncoming([]);
                    setRevisionId(null);
                  }}
                >
                  Clear Package
                </button>
              </div>
            </section>

            <section className={`${panel} mt-6`}>
              <h2 className="gm-section-heading">
                Trade Negotiations
              </h2>

              {!negotiations.length && (
                <p className="mt-4 text-sm text-slate-400">
                  No trade proposals submitted yet.
                </p>
              )}

              <div className="mt-4 space-y-3">
                {negotiations.map(n => {
                  const p = n.currentProposal;
                  const humanIsA = p.teamAId === humanTeamId;

                  const send = humanIsA
                    ? p.teamAPlayerIds
                    : p.teamBPlayerIds;

                  const receive = humanIsA
                    ? p.teamBPlayerIds
                    : p.teamAPlayerIds;

                  const active = ["accepted", "counteroffer"]
                    .includes(n.status);

                  const expired =
                    n.updatedDate !== universe.currentDate;

                  return (
                    <div
                      key={n.id}
                      className="gm-trade-history-card"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold">
                          {teams.find(t => t.id === n.aiTeamId)?.name}
                        </h3>

                        <span className="gm-trade-status" data-status={n.status}>
                          {n.status}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-slate-400">
                        {n.updatedDate}
                      </p>

                      <p className="mt-3 text-sm">
                        <span className="text-red-300">Send: </span>
                        {playerNames(send)}
                      </p>

                      <p className="mt-2 text-sm">
                        <span className="text-green-300">Receive: </span>
                        {playerNames(receive)}
                      </p>

                      <p className="mt-3 text-sm text-slate-400">
                        {n.reason}
                      </p>

                      {active && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={button}
                            disabled={busy || expired || !calendar?.tradesAllowed}
                            onClick={() => handleNegotiation(n.id, "accept")}
                          >
                            Complete Trade
                          </button>

                          <button
                            type="button"
                            disabled={busy || !calendar?.tradesAllowed}
                            className="gm-button"
                            onClick={() => {
                              setPartnerId(n.aiTeamId);
                              setOutgoing([...send]);
                              setIncoming([...receive]);
                              setRevisionId(n.id);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            Revise Offer
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            className="gm-button gm-trade-withdraw"
                            onClick={() => handleNegotiation(n.id, "withdraw")}
                          >
                            Withdraw
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className={`${panel} mt-6`}>
              <h2 className="gm-section-heading">
                League Trade History
              </h2>

              <div className="mt-4 max-h-96 space-y-3 overflow-auto">
                {universe.transactions
                  .filter(t => t.type === "trade")
                  .slice()
                  .reverse()
                  .map(t => (
                    <div
                      key={t.id}
                      className="gm-trade-history-card"
                    >
                      <p className="text-xs text-slate-400">
                        {t.date}
                        {t.teamIds.includes(humanTeamId)
                          ? " · Your organization"
                          : " · League trade"}
                      </p>

                      <p className="mt-2 text-sm">
                        {t.description}
                      </p>
                    </div>
                  ))}

                {!universe.transactions.some(t => t.type === "trade") && (
                  <p className="text-sm text-slate-400">
                    No completed trades.
                  </p>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
