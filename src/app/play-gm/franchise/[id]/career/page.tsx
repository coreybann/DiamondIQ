"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import * as storage from "@/lib/play-gm/franchiseStorage";

import {
  initializePlayerCareerHistory,
} from "@/lib/play-gm/initializePlayerCareerHistory";

import {
  preserveRetiredPlayerCareers,
} from "@/lib/play-gm/preserveRetiredPlayerCareers";

import {
  calculatePlayerCareerStatistics,
} from "@/lib/play-gm/calculatePlayerCareerStatistics";

import {
  calculateRecordedCareerEarnings,
} from "@/lib/play-gm/updateCareerContractHistory";

import type {
  GMUniverse,
} from "@/lib/play-gm/universeTypes";

type CareerTab =
  | "overview"
  | "seasons"
  | "organizations"
  | "contracts"
  | "transactions"
  | "milestones";

const tabs: { id: CareerTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "seasons", label: "Season Statistics" },
  { id: "organizations", label: "Organizations" },
  { id: "contracts", label: "Contracts & Earnings" },
  { id: "transactions", label: "Transactions" },
  { id: "milestones", label: "Milestones" },
];

function number(
  value: number | null | undefined,
  digits = 0
): string {
  return value == null
    ? "—"
    : value.toLocaleString("en-US", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
}

function money(value: number | null): string {
  return value === null
    ? "Unknown"
    : "$" + number(value, 3) + "M";
}

function innings(
  outs: number | null | undefined
): string {
  if (outs == null) return "—";

  return Math.floor(outs / 3) + "." + (outs % 3);
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="gm-admin-metric p-4">
      <div className="text-xs uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="gm-admin-metric-value mt-2">
        {value}
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="gm-admin-empty p-5 text-sm text-slate-400">
      {text}
    </p>
  );
}

export default function PlayerCareerHistoryPage() {
  const params = useParams<{ id: string }>();

  const [universe, setUniverse] =
    useState<GMUniverse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");

  const [status, setStatus] = useState("all");

  const [team, setTeam] = useState("all");

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [tab, setTab] =
    useState<CareerTab>("overview");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const save = await storage.getFranchise(
          params.id
        );

        if (!save?.universe) {
          throw new Error(
            "Franchise universe is unavailable."
          );
        }

        const prepared =
          preserveRetiredPlayerCareers(
            initializePlayerCareerHistory(
              save.universe
            )
          );

        if (!cancelled) {
          setUniverse(prepared);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load career history."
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

  const careers =
    universe?.playerCareerHistory?.players ?? [];

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return careers.filter(career => {
      if (
        query &&
        !career.identity.name.toLowerCase().includes(query)
      ) {
        return false;
      }

      if (
        status !== "all" &&
        career.status !== status
      ) {
        return false;
      }

      if (
        team !== "all" &&
        !career.organizations.some(
          item => String(item.teamId) === team
        )
      ) {
        return false;
      }

      return true;
    }).sort(
      (a, b) =>
        a.identity.name.localeCompare(b.identity.name)
    );
  }, [careers, search, status, team]);

  const selected = filtered.find(
    career => career.identity.playerId === selectedId
  ) ?? filtered[0];

  const summary = useMemo(
    () =>
      selected
        ? calculatePlayerCareerStatistics(selected)
        : null,
    [selected]
  );

  const earnings = useMemo(
    () =>
      selected
        ? calculateRecordedCareerEarnings(selected)
        : null,
    [selected]
  );

  function teamName(id: number): string {
    return universe?.teams.find(
      item => item.id === id
    )?.name ?? "Team " + id;
  }

  if (loading) {
    return (
      <div className="p-8 text-slate-300">
        Loading player career history...
      </div>
    );
  }

  if (error || !universe) {
    return (
      <div className="p-8">
        <p className="text-red-400">
          {error || "Career history unavailable."}
        </p>
        <Link
          href={"/play-gm/franchise/" + params.id}
          className="mt-4 inline-block text-blue-400"
        >
          Return to Headquarters
        </Link>
      </div>
    );
  }

  return (
    <main className="gm-content gm-admin-workspace">
      <Link
        href={"/play-gm/franchise/" + params.id}
        className="gm-button"
      >
        ← Front Office Headquarters
      </Link>

      <h1 className="gm-heading mt-5">
        Player Career History
      </h1>

      <p className="mt-2 text-sm text-slate-400">
        Explore recorded player careers, transactions,
        contracts and achievements.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric
          label="Career Profiles"
          value={number(careers.length)}
        />
        <Metric
          label="Active Players"
          value={number(careers.filter(
            item => item.status === "active"
          ).length)}
        />
        <Metric
          label="Retired Players"
          value={number(careers.filter(
            item => item.status === "retired"
          ).length)}
        />
        <Metric
          label="Recorded Milestones"
          value={number(careers.reduce(
            (total, item) =>
              total + item.milestones.length,
            0
          ))}
        />
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-3">
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search players..."
          aria-label="Search players"
          className="gm-admin-control"
        />

        <select
          value={status}
          onChange={event => setStatus(event.target.value)}
          aria-label="Career status"
          className="gm-admin-control"
        >
          <option value="all">All Players</option>
          <option value="active">Active Players</option>
          <option value="retired">Retired Players</option>
        </select>

        <select
          value={team}
          onChange={event => setTeam(event.target.value)}
          aria-label="Career organization"
          className="gm-admin-control"
        >
          <option value="all">All Organizations</option>
          {universe.teams.map(item => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <div className="gm-career-workspace mt-6">
        <aside className="gm-panel gm-career-sidebar p-3">
          <p className="mb-3 px-2 text-xs text-slate-400">
            {number(filtered.length)} matching players
          </p>

          <div className="max-h-[700px] space-y-1 overflow-y-auto">
            {filtered.map(career => (
              <button
                key={career.identity.playerId}
                onClick={() =>
                  setSelectedId(career.identity.playerId)
                }
                className={
                  "gm-career-player " +
                  (selected?.identity.playerId ===
                    career.identity.playerId
                    ? "is-selected"
                    : "")
                }
              >
                <img
                  src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_80,q_auto:best/v1/people/${career.identity.playerId}/headshot/67/current`}
                  alt=""
                  loading="lazy"
                  onError={event => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold">
                    {career.identity.name}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {career.identity.position} · {career.status}
                  </div>
                </div>
              </button>
            ))}

            {filtered.length === 0 && (
              <Empty text="No matching players." />
            )}
          </div>
        </aside>

        <section className="gm-panel gm-career-detail min-w-0 p-5">
          {!selected || !summary ? (
            <Empty text="Select a player to view career history." />
          ) : (
            <>
              <div className="gm-career-header flex flex-wrap items-center justify-between gap-4">
                <div className="gm-career-identity">
                  <img
                    src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_240,q_auto:best/v1/people/${selected.identity.playerId}/headshot/67/current`}
                    alt=""
                    onError={event => {
                      event.currentTarget.style.visibility = "hidden";
                    }}
                  />
                  <div>
                  <h2 className="text-2xl font-bold">
                    {selected.identity.name}
                  </h2>

                  <p className="mt-1 text-sm text-slate-400">
                    {selected.identity.position}
                    {" · Bats: " + selected.identity.bats}
                    {" · Throws: " + selected.identity.throws}
                  </p>
                  {universe.players.some(
                    player => player.id === selected.identity.playerId
                  ) && (
                    <Link
                      href={"/play-gm/franchise/" + params.id +
                        "/players/" + selected.identity.playerId}
                      className="gm-admin-profile mt-2"
                    >
                      View Player Profile
                    </Link>
                  )}
                  </div>
                </div>

                <span className={
                  "gm-admin-status " +
                  (selected.status === "active" ? "is-active" : "")
                }>
                  {selected.status}
                </span>
              </div>

              {selected.retirementDate && (
                <p className="mt-3 text-sm text-slate-400">
                  Retired: {selected.retirementDate}
                </p>
              )}

              <div className="mt-6 flex flex-wrap gap-2 border-b border-white/10 pb-4">
                {tabs.map(item => (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={
                      "gm-admin-tab " +
                      (tab === item.id ? "is-active" : "")
                    }
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-5">
                {tab === "overview" && (
                  <>
                    <p className="mb-4 text-xs text-slate-400">
                      Totals include recorded seasons only,
                      not necessarily the player's full MLB career.
                    </p>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <Metric label="Tracked Seasons" value={number(summary.seasonsPlayed)} />
                      <Metric label="Historical Seasons" value={number(summary.historicalSeasons)} />
                      <Metric label="Simulated Seasons" value={number(summary.simulatedSeasons)} />
                    </div>

                    <h3 className="gm-section-heading mb-3 mt-6">
                      Regular Season Batting
                    </h3>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <Metric label="Hits" value={number(summary.regularSeasonBatting?.hits)} />
                      <Metric label="Home Runs" value={number(summary.regularSeasonBatting?.homeRuns)} />
                      <Metric label="RBIs" value={number(summary.regularSeasonBatting?.runsBattedIn)} />
                      <Metric label="AVG" value={number(summary.battingRates.battingAverage, 3)} />
                      <Metric label="SLG" value={number(summary.battingRates.sluggingPercentage, 3)} />
                      <Metric label="OPS" value={number(summary.battingRates.ops, 3)} />
                    </div>

                    <h3 className="gm-section-heading mb-3 mt-6">
                      Regular Season Pitching
                    </h3>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <Metric label="Innings" value={innings(summary.regularSeasonPitching?.outsRecorded)} />
                      <Metric label="Strikeouts" value={number(summary.regularSeasonPitching?.strikeouts)} />
                      <Metric label="WHIP" value={number(summary.pitchingRates.whip, 2)} />
                      <Metric label="RA/9" value={number(summary.pitchingRates.runsAllowedPerNine, 2)} />
                      <Metric label="K/9" value={number(summary.pitchingRates.strikeoutsPerNine, 2)} />
                      <Metric label="BB/9" value={number(summary.pitchingRates.walksPerNine, 2)} />
                    </div>

                    <h3 className="gm-section-heading mb-3 mt-6">
                      Postseason Career
                    </h3>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <Metric label="Hits" value={number(summary.postseasonBatting?.hits)} />
                      <Metric label="Home Runs" value={number(summary.postseasonBatting?.homeRuns)} />
                      <Metric label="RBIs" value={number(summary.postseasonBatting?.runsBattedIn)} />
                      <Metric label="Innings" value={innings(summary.postseasonPitching?.outsRecorded)} />
                      <Metric label="Strikeouts" value={number(summary.postseasonPitching?.strikeouts)} />
                      <Metric label="WHIP" value={number(summary.postseasonPitchingRates.whip, 2)} />
                    </div>
                  </>
                )}

                {tab === "seasons" && (
                  <>
                    {selected.seasons.length === 0 ? (
                      <Empty text="No recorded season statistics yet." />
                    ) : (
                      <div className="space-y-4">
                        {selected.seasons.map(season => (
                          <div
                            key={season.season}
                            className="gm-admin-record p-4"
                          >
                            <div className="flex flex-wrap justify-between gap-2">
                              <h3 className="font-bold">
                                {season.season}
                              </h3>
                              <span className="text-xs text-slate-400">
                                {season.source} · {season.completed ? "Completed" : "In progress"}
                              </span>
                            </div>

                            <p className="mt-2 text-sm text-slate-400">
                              {season.teamIds.map(teamName).join(", ")}
                            </p>

                            <div className="mt-4 overflow-x-auto">
                              <table className="gm-table w-full whitespace-nowrap text-left text-sm">
                                <thead className="gm-admin-table-header text-xs">
                                  <tr>
                                    <th className="p-2">Batting</th>
                                    <th className="p-2">G</th>
                                    <th className="p-2">AB</th>
                                    <th className="p-2">H</th>
                                    <th className="p-2">HR</th>
                                    <th className="p-2">RBI</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {[
                                    ["Regular Season", season.regularSeasonBatting],
                                    ["Postseason", season.postseasonBatting],
                                  ].map(([label, stats]) => {
                                    const values = typeof stats === "object" ? stats : null;

                                    return (
                                      <tr key={String(label)} className="border-t border-white/10">
                                        <td className="p-2">{String(label)}</td>
                                        <td className="p-2">{number(values?.games)}</td>
                                        <td className="p-2">{number(values?.atBats)}</td>
                                        <td className="p-2">{number(values?.hits)}</td>
                                        <td className="p-2">{number(values?.homeRuns)}</td>
                                        <td className="p-2">{number(values?.runsBattedIn)}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            <div className="mt-4 overflow-x-auto">
                              <table className="gm-table w-full whitespace-nowrap text-left text-sm">
                                <thead className="gm-admin-table-header text-xs">
                                  <tr>
                                    <th className="p-2">Pitching</th>
                                    <th className="p-2">G</th>
                                    <th className="p-2">IP</th>
                                    <th className="p-2">K</th>
                                    <th className="p-2">BB</th>
                                    <th className="p-2">R</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {[
                                    ["Regular Season", season.regularSeasonPitching],
                                    ["Postseason", season.postseasonPitching],
                                  ].map(([label, stats]) => {
                                    const values = typeof stats === "object" ? stats : null;

                                    return (
                                      <tr key={String(label)} className="border-t border-white/10">
                                        <td className="p-2">{String(label)}</td>
                                        <td className="p-2">{number(values?.games)}</td>
                                        <td className="p-2">{innings(values?.outsRecorded)}</td>
                                        <td className="p-2">{number(values?.strikeouts)}</td>
                                        <td className="p-2">{number(values?.walksAllowed)}</td>
                                        <td className="p-2">{number(values?.runsAllowed)}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {tab === "organizations" && (
                  <div className="space-y-3">
                    {selected.organizations.length === 0 && (
                      <Empty text="No recorded organization history." />
                    )}

                    {selected.organizations.map((item, index) => (
                      <div key={index} className="gm-admin-record p-4">
                        <h3 className="gm-admin-team">
                          <img
                            src={`https://www.mlbstatic.com/team-logos/${item.teamId}.svg`}
                            alt=""
                            loading="lazy"
                            onError={event => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          {teamName(item.teamId)}
                        </h3>
                        <p className="mt-2 text-sm text-slate-400">
                          {item.joinedDate ?? "Unknown start"}
                          {" — "}
                          {item.departedDate ?? "Present"}
                        </p>
                        <p className="mt-1 text-xs capitalize text-slate-400">
                          {item.source}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "contracts" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Metric
                        label="Recorded Salary Earnings"
                        value={money(earnings?.knownSalaryMillions ?? null)}
                      />
                      <Metric
                        label="Recorded Total Earnings"
                        value={money(earnings?.totalEarningsMillions ?? null)}
                      />
                    </div>

                    <p className="my-4 text-xs text-slate-400">
                      Contract commitments are not actual earnings.
                      Financial records may be incomplete.
                    </p>

                    <div className="space-y-3">
                      {selected.contracts.length === 0 && (
                        <Empty text="No recorded contract history." />
                      )}

                      {selected.contracts.map(item => (
                        <div key={item.id} className="gm-admin-record p-4">
                          <h3 className="gm-admin-team">
                          <img
                            src={`https://www.mlbstatic.com/team-logos/${item.teamId}.svg`}
                            alt=""
                            loading="lazy"
                            onError={event => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          {teamName(item.teamId)}
                        </h3>

                          <p className="mt-1 text-sm capitalize text-slate-400">
                            {item.contractType} · {item.source}
                          </p>

                          <p className="mt-2 text-sm">
                            {item.startSeason}
                            {" — "}
                            {item.endSeason ?? "Unknown"}
                          </p>

                          <div className="mt-3 grid grid-cols-2 gap-3">
                            <Metric label="Annual Salary" value={money(item.annualSalaryMillions)} />
                            <Metric label="Guaranteed Value" value={money(item.guaranteedValueMillions)} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {tab === "transactions" && (
                  <div className="space-y-3">
                    {selected.transactions.length === 0 && (
                      <Empty text="No recorded transactions." />
                    )}

                    {[...selected.transactions].reverse().map(item => (
                      <div key={item.transactionId} className="gm-admin-record p-4">
                        <div className="flex justify-between gap-3 text-xs text-slate-400">
                          <span className="capitalize">{item.type}</span>
                          <span>{item.date}</span>
                        </div>
                        <p className="mt-2 text-sm">
                          {item.description}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          {item.teamIds.map(teamName).join(", ")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "milestones" && (
                  <div className="space-y-3">
                    {selected.milestones.length === 0 && (
                      <Empty text="No recorded career milestones." />
                    )}

                    {[...selected.milestones].reverse().map(item => (
                      <div key={item.id} className="gm-admin-milestone p-4">
                        <p className="text-sm font-semibold text-amber-300">
                          {item.description}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          {item.date} · {item.category}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
