"use client";

import Link from "next/link";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { useParams } from "next/navigation";

import {
  getFranchise,
} from "@/lib/play-gm/franchiseStorage";

import {
  updateFranchiseUniverse,
} from "@/lib/play-gm/updateFranchiseUniverse";

import {
  assignAmateurScouting,
  getScoutingResources,
} from "@/lib/play-gm/manageAmateurScouting";

import {
  getCurrentDraftPick,
} from "@/lib/play-gm/validateDraftSelection";

import {
  advanceAmateurDraft,
  submitHumanDraftSelection,
} from "@/lib/play-gm/advanceAmateurDraft";

import {
  calculateDraftSigningDemand,
  negotiateDraftSigning,
} from "@/lib/play-gm/negotiateDraftSigning";

import {
  completeDraftSigning,
} from "@/lib/play-gm/completeDraftSigning";

import type {
  GMUniverse,
} from "@/lib/play-gm/universeTypes";

type Save = NonNullable<
  Awaited<ReturnType<typeof getFranchise>>
>;

type Tab =
  | "overview"
  | "scouting"
  | "board"
  | "signings"
  | "pools";

const tabs: { id: Tab; label: string }[] = [
  { id: "overview", label: "Draft Overview" },
  { id: "scouting", label: "Prospect Scouting" },
  { id: "board", label: "Draft Board" },
  { id: "signings", label: "Signing Negotiations" },
  { id: "pools", label: "Bonus Pools" },
];

const buttonClass =
  "gm-draft-button";

const panelClass =
  "gm-panel gm-draft-panel";

function money(value: number | null | undefined) {
  return value == null
    ? "—"
    : "$" + value.toFixed(3) + "M";
}

export default function DraftCenterPage() {
  const params = useParams<{ id: string }>();

  const [franchise, setFranchise] =
    useState<Save | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [tab, setTab] = useState<Tab>("overview");

  const [search, setSearch] = useState("");
  const [position, setPosition] = useState("all");

  const [pageIndex, setPageIndex] = useState(0);
  const [round, setRound] = useState("all");

  const [offers, setOffers] =
    useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;

    getFranchise(params.id)
      .then(save => {
        if (!cancelled) {
          setFranchise(save ?? null);
        }
      })
      .catch(reason => {
        if (!cancelled) {
          setError(String(reason));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const universe = franchise?.universe;
  const draft = universe?.amateurDraft;
  const teamId = franchise?.teamId;

  const currentPick = universe
    ? getCurrentDraftPick(universe)
    : null;

  const humanOnClock =
    currentPick !== null &&
    currentPick.selectingTeamId === teamId;

  const reports = useMemo(() => {
    return new Map(
      (draft?.scoutingReports ?? [])
        .filter(report => report.teamId === teamId)
        .map(report => [report.prospectId, report])
    );
  }, [draft, teamId]);

  const prospects = useMemo(() => {
    return (draft?.prospects ?? [])
      .filter(prospect =>
        prospect.status === "available" &&
        (
          position === "all" ||
          prospect.position === position
        ) &&
        prospect.name.toLowerCase().includes(
          search.toLowerCase()
        )
      )
      .sort((a, b) =>
        (
          reports.get(b.id)?.potentialTalentEstimate ?? -1
        ) -
        (
          reports.get(a.id)?.potentialTalentEstimate ?? -1
        ) ||
        a.name.localeCompare(b.name)
      );
  }, [draft, position, search, reports]);

  const prospectMap = useMemo(() => {
    return new Map(
      (draft?.prospects ?? []).map(
        prospect => [prospect.id, prospect]
      )
    );
  }, [draft]);

  const ownSignings =
    draft?.signings.filter(
      signing => signing.teamId === teamId
    ) ?? [];

  const ownPool = draft?.bonusPools.find(
    pool => pool.teamId === teamId
  );

  const resources =
    universe && draft && teamId !== undefined &&
    (
      draft.status === "scouting" ||
      draft.status === "in-progress"
    )
      ? getScoutingResources(universe, teamId)
      : null;

  function teamName(id: number) {
    return universe?.teams.find(
      team => team.id === id
    )?.abbreviation ?? String(id);
  }

  async function persist(
    updater: (current: GMUniverse) => GMUniverse,
    successMessage: string
  ) {
    if (!franchise || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const updated = await updateFranchiseUniverse(
        franchise.id,
        updater,
        franchise.revision ?? 0
      );

      setFranchise(updated);
      setMessage(successMessage);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : String(reason)
      );
    } finally {
      setBusy(false);
    }
  }

  function scout(prospectId: string) {
    if (!franchise) return;

    void persist(
      current => assignAmateurScouting(
        current,
        prospectId,
        franchise.teamId,
        franchise.id
      ).universe,
      "Scouting observation saved."
    );
  }

  function selectProspect(prospectId: string) {
    if (!franchise || !humanOnClock) return;

    const name = prospectMap.get(prospectId)?.name;

    if (!window.confirm(
      `Draft ${name ?? "this prospect"}?`
    )) return;

    void persist(
      current => submitHumanDraftSelection(
        current,
        franchise.teamId,
        prospectId,
        franchise.id
      ).universe,
      "Draft selection saved. AI selections processed."
    );
  }

  function negotiate(prospectId: string) {
    if (!franchise) return;

    const amount = Number(offers[prospectId]);

    void persist(
      current => negotiateDraftSigning(
        current,
        franchise.teamId,
        prospectId,
        amount,
        franchise.id
      ).universe,
      "Signing negotiation saved."
    );
  }

  function finalize(prospectId: string) {
    if (!franchise) return;

    if (!window.confirm(
      "Finalize this amateur signing?"
    )) return;

    void persist(
      current => completeDraftSigning(
        current,
        franchise.teamId,
        prospectId
      ).universe,
      "Prospect signed and assigned to your minor league system."
    );
  }

  if (loading) {
    return (
      <main className="p-8 text-slate-300">
        Loading Draft Center...
      </main>
    );
  }

  return (
    <main className="gm-screen gm-content gm-draft-screen">
      <Link
        href={`/play-gm/franchise/${params.id}`}
        className="gm-button gm-draft-back"
      >
        ← Headquarters
      </Link>

      <header className="gm-draft-header">
        <div>
          <p className="gm-eyebrow">
            {franchise?.teamName} · {universe?.season}
          </p>
          <h1 className="gm-heading">
            Amateur Draft Center
          </h1>
          <p className="gm-muted">
            Scout amateur talent, build your draft class and negotiate signing bonuses.
          </p>
        </div>
        {franchise && (
          <img
            className="gm-draft-team-logo"
            src={`https://www.mlbstatic.com/team-logos/${franchise.teamId}.svg`}
            alt={franchise.teamName}
            onError={event => {
              event.currentTarget.style.visibility = "hidden";
            }}
          />
        )}
      </header>

      {error && (
        <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-red-300">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-green-400/30 bg-green-500/10 p-4 text-green-300">
          {message}
        </div>
      )}

      {!draft || !universe ? (
        <section className={panelClass}>
          <h2 className="gm-section-heading">
            Draft preparation has not started
          </h2>
          <p className="mt-3 text-slate-300">
            Advance the franchise calendar to the amateur
            scouting period to initialize the draft class,
            draft order, and signing bonus pools.
          </p>
        </section>
      ) : (
        <>
          <section className="gm-draft-metrics">
            {[
              ["Draft Status", draft.status.replaceAll("-", " ")],
              ["Selections", `${draft.picks.filter(p => p.status === "selected").length}/${draft.picks.length}`],
              ["Your Draft Class", String(ownSignings.length)],
              ["Available Bonus Pool", money(
                ownPool?.allocatedMillions == null
                  ? null
                  : ownPool.allocatedMillions -
                    ownPool.committedMillions -
                    ownPool.spentMillions
              )],
            ].map(([label, value]) => (
              <div key={label} className={panelClass}>
                <p className="gm-stat-label">
                  {label}
                </p>
                <p className="gm-stat-value capitalize">
                  {value}
                </p>
              </div>
            ))}
          </section>

          <div className="gm-draft-tabs">
            {tabs.map(item => (
              <button
                key={item.id}
                aria-pressed={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                  setPageIndex(0);
                }}
                className={
                  buttonClass +
                  (tab === item.id
                    ? " gm-draft-tab-active"
                    : "")
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "overview" && (
            <section className={panelClass}>
              <h2 className="gm-section-heading">
                Draft Calendar
              </h2>

              <div className="gm-draft-calendar">
                {[
                  ["Draft Begins", draft.draftStartDate],
                  ["Scheduled Draft End", draft.draftEndDate],
                  ["Signing Deadline", draft.signingDeadline],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-sm text-slate-400">
                      {label}
                    </p>
                    <p className="mt-1 font-semibold">
                      {value ?? "TBD"}
                    </p>
                  </div>
                ))}
              </div>

              <p className="mt-5 text-sm text-slate-400">
                Draft class, calendar, order, and bonus
                allocations are simulated.
              </p>

              {currentPick && (
                <div className="gm-draft-clock">
                  <h3 className="font-bold">
                    {humanOnClock
                      ? "Your organization is on the clock"
                      : `${teamName(currentPick.selectingTeamId)} is on the clock`}
                  </h3>
                  <p className="mt-2 text-sm text-slate-300">
                    Round {currentPick.round} • Overall pick {currentPick.overallPick}
                  </p>

                  <button
                    disabled={busy}
                    className={buttonClass + " mt-4"}
                    onClick={() => {
                      if (!franchise) return;

                      if (humanOnClock) {
                        setTab("scouting");
                      } else {
                        void persist(
                          current => advanceAmateurDraft(
                            current,
                            franchise.teamId,
                            franchise.id
                          ).universe,
                          "AI draft selections processed."
                        );
                      }
                    }}
                  >
                    {humanOnClock
                      ? "Make Draft Selection"
                      : "Advance AI Selections"}
                  </button>
                </div>
              )}
            </section>
          )}

          {tab === "scouting" && (
            <section className={panelClass}>
              <h2 className="gm-section-heading">
                Available Amateur Prospects
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Talent estimates are based on your
                organization's scouting reports.
              </p>

              {resources && (
                <p className="gm-draft-resources">
                  Daily scouting observations remaining:
                  {" "}
                  {resources.dailyCapacity -
                    resources.observationsUsed}
                </p>
              )}

              <div className="gm-draft-scouting-summary">
                <span>{prospects.length} matching prospects</span>
                <span>{reports.size} organization scouting reports</span>
              </div>

              <div className="gm-draft-filters">
                <input
                  value={search}
                  onChange={event => {
                    setSearch(event.target.value);
                    setPageIndex(0);
                  }}
                  placeholder="Search prospects"
                  className="gm-draft-input"
                />

                <select
                  value={position}
                  onChange={event => {
                    setPosition(event.target.value);
                    setPageIndex(0);
                  }}
                  className="gm-draft-input"
                >
                  {["all", "SP", "RP", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"].map(pos => (
                    <option key={pos} value={pos}>
                      {pos === "all" ? "All Positions" : pos}
                    </option>
                  ))}
                </select>
              </div>

              <div className="gm-draft-table-wrap">
                <table className="gm-table gm-draft-table">
                  <thead className="text-slate-400">
                    <tr>
                      {["Prospect", "Age", "Pos", "Background", "Current", "Potential", "Confidence", "Actions"].map(label => (
                        <th key={label} className="p-3">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {prospects.slice(
                      pageIndex * 50,
                      pageIndex * 50 + 50
                    ).map(prospect => {
                      const report = reports.get(prospect.id);

                      return (
                        <tr
                          key={prospect.id}
                          className="border-t border-slate-700/60"
                        >
                          <td className="p-3 font-semibold">
                            {prospect.name}
                          </td>
                          <td className="p-3">{prospect.age}</td>
                          <td className="p-3">{prospect.position}</td>
                          <td className="p-3 capitalize">
                            {prospect.background.replaceAll("-", " ")}
                          </td>
                          <td className="p-3">
                            {report?.currentTalentEstimate ?? "—"}
                          </td>
                          <td className="p-3">
                            <span className="gm-draft-potential">
                              {report?.potentialTalentEstimate ?? "—"}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="gm-draft-confidence">
                              <span>
                                {report ? `${report.confidence}%` : "Unscouted"}
                              </span>
                              {report && (
                                <div className="gm-draft-confidence-track">
                                  <div
                                    style={{
                                      width: `${Math.max(0, Math.min(100, report.confidence))}%`
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="flex gap-2 p-3">
                            <button
                              className={buttonClass}
                              disabled={
                                busy ||
                                !resources ||
                                resources.observationsUsed >=
                                  resources.dailyCapacity ||
                                report?.evaluatedDate ===
                                  universe.currentDate
                              }
                              onClick={() => scout(prospect.id)}
                            >
                              Scout
                            </button>

                            {humanOnClock && (
                              <button
                                className={buttonClass}
                                disabled={busy}
                                onClick={() => selectProspect(prospect.id)}
                              >
                                Draft
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <button
                  className={buttonClass}
                  disabled={pageIndex === 0}
                  onClick={() => setPageIndex(p => p - 1)}
                >
                  Previous
                </button>
                <span className="text-sm text-slate-400">
                  Page {pageIndex + 1} of {Math.max(1, Math.ceil(prospects.length / 50))}
                </span>
                <button
                  className={buttonClass}
                  disabled={(pageIndex + 1) * 50 >= prospects.length}
                  onClick={() => setPageIndex(p => p + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          )}

          {tab === "board" && (
            <section className={panelClass}>
              <h2 className="gm-section-heading">
                Draft Board
              </h2>

              <select
                value={round}
                onChange={event => setRound(event.target.value)}
                className="my-5 gm-draft-input"
              >
                <option value="all">All Rounds</option>
                {Array.from({ length: 20 }, (_, i) => i + 1).map(value => (
                  <option key={value} value={value}>
                    Round {value}
                  </option>
                ))}
              </select>

              <div className="gm-draft-table-wrap">
                <table className="gm-table gm-draft-table">
                  <thead className="text-slate-400">
                    <tr>
                      {["Pick", "Round", "Team", "Prospect", "Slot Value", "Status"].map(label => (
                        <th key={label} className="p-3">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {draft.picks
                      .filter(pick =>
                        round === "all" ||
                        pick.round === Number(round)
                      )
                      .map(pick => (
                        <tr
                          key={pick.id}
                          className={
                            "border-t border-slate-700/60 " +
                            (pick.selectingTeamId === teamId
                              ? "gm-draft-own-team"
                              : "")
                          }
                        >
                          <td className="p-3">{pick.overallPick}</td>
                          <td className="p-3">{pick.round}</td>
                          <td className="p-3">{teamName(pick.selectingTeamId)}</td>
                          <td className="p-3">
                            {pick.prospectId
                              ? prospectMap.get(pick.prospectId)?.name
                              : "—"}
                          </td>
                          <td className="p-3">{money(pick.slotValueMillions)}</td>
                          <td className="p-3 capitalize">{pick.status}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === "signings" && (
            <section className={panelClass}>
              <h2 className="gm-section-heading">
                Your Draft Signing Negotiations
              </h2>

              {ownSignings.length === 0 && (
                <p className="mt-4 text-slate-400">
                  No prospects drafted yet.
                </p>
              )}

              <div className="mt-5 space-y-4">
                {ownSignings.map(signing => {
                  const prospect = prospectMap.get(signing.prospectId);

                  const pick = draft.picks.find(
                    item => item.id === signing.pickId
                  );

                  const canNegotiate =
                    draft.status === "signing-period" &&
                    (
                      signing.status === "pending" ||
                      signing.status === "negotiating"
                    );

                  const demand =
                    canNegotiate && franchise
                      ? calculateDraftSigningDemand(
                          universe,
                          franchise.teamId,
                          signing.prospectId,
                          franchise.id
                        )
                      : signing.bonusDemandMillions;

                  return (
                    <div
                      key={signing.prospectId}
                      className="gm-draft-signing-card"
                    >
                      <h3 className="font-bold">
                        {prospect?.name}
                        {" • "}
                        {prospect?.position}
                      </h3>

                      <p className="mt-2 text-sm text-slate-400">
                        Round {pick?.round} • Pick {pick?.overallPick}
                        {" • "}
                        {signing.status}
                      </p>

                      <div className="gm-draft-signing-details">
                        <span>Slot: {money(pick?.slotValueMillions)}</span>
                        <span>Demand: {money(demand)}</span>
                        <span>Latest offer: {money(signing.latestOfferMillions)}</span>
                        <span>Decision: {signing.negotiationDecision ?? "—"}</span>
                        <span>Signing bonus: {money(signing.signingBonusMillions)}</span>
                      </div>

                      {canNegotiate && (
                        <div className="mt-4 flex flex-wrap gap-3">
                          {signing.negotiationDecision === "accepted" ? (
                            <button
                              className={buttonClass}
                              disabled={busy}
                              onClick={() => finalize(signing.prospectId)}
                            >
                              Finalize Signing
                            </button>
                          ) : (
                            <>
                              <input
                                type="number"
                                min="0.000001"
                                step="0.000001"
                                placeholder="Bonus in millions"
                                value={offers[signing.prospectId] ?? ""}
                                onChange={event =>
                                  setOffers(previous => ({
                                    ...previous,
                                    [signing.prospectId]: event.target.value,
                                  }))
                                }
                                className="gm-draft-input"
                              />
                              <button
                                className={buttonClass}
                                disabled={
                                  busy ||
                                  !offers[signing.prospectId] ||
                                  signing.lastNegotiationDate === universe.currentDate
                                }
                                onClick={() => negotiate(signing.prospectId)}
                              >
                                Submit Offer
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {tab === "pools" && (
            <section className={panelClass}>
              <h2 className="gm-section-heading">
                League Draft Bonus Pools
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Amateur signing bonus pools are separate
                from MLB team payrolls.
              </p>

              <div className="gm-draft-table-wrap mt-5">
                <table className="gm-table gm-draft-table">
                  <thead className="text-slate-400">
                    <tr>
                      {["Organization", "Allocated", "Committed", "Spent", "Remaining"].map(label => (
                        <th key={label} className="p-3">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {[...draft.bonusPools]
                      .sort((a, b) =>
                        (b.allocatedMillions ?? 0) -
                        (a.allocatedMillions ?? 0)
                      )
                      .map(pool => (
                        <tr
                          key={pool.teamId}
                          className={
                            "border-t border-slate-700/60 " +
                            (pool.teamId === teamId
                              ? "gm-draft-own-team"
                              : "")
                          }
                        >
                          <td className="p-3 font-semibold">
                            {teamName(pool.teamId)}
                          </td>
                          <td className="p-3">{money(pool.allocatedMillions)}</td>
                          <td className="p-3">{money(pool.committedMillions)}</td>
                          <td className="p-3">{money(pool.spentMillions)}</td>
                          <td className="p-3">
                            {money(
                              pool.allocatedMillions === null
                                ? null
                                : pool.allocatedMillions -
                                  pool.committedMillions -
                                  pool.spentMillions
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
