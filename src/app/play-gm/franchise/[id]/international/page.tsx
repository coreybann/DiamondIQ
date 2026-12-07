"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";



import * as storage from "@/lib/play-gm/franchiseStorage";

type FranchiseSave = NonNullable<
  Awaited<ReturnType<typeof storage.getFranchise>>
>;

import {
  updateFranchiseUniverse,
} from "@/lib/play-gm/updateFranchiseUniverse";

import {
  initializeInternationalSigningPeriod,
} from "@/lib/play-gm/internationalSigningCalendar";

import {
  generateInternationalProspects,
} from "@/lib/play-gm/generateInternationalProspects";

import {
  initializeInternationalBonusPools,
  getOrganizationInternationalBonusPool,
  getInternationalBonusPoolRemaining,
} from "@/lib/play-gm/internationalBonusPools";

import {
  initializeInternationalScoutingResources,
  getInternationalScoutingResources,
  discoverInternationalProspects,
  spendInternationalScoutingPoints,
} from "@/lib/play-gm/internationalScoutingResources";

import {
  submitInternationalSigningOffer,
  withdrawInternationalSigningOffer,
} from "@/lib/play-gm/internationalSigningOffers";

import type {
  GMUniverse,
} from "@/lib/play-gm/universeTypes";

type Tab = "prospects" | "offers" | "signings";

function money(value: number): string {
  return "$" + Math.round(value * 1000000)
    .toLocaleString("en-US");
}

const buttonClass =
  "gm-button gm-button-primary";

export default function InternationalFreeAgencyPage() {
  const params = useParams<{ id: string }>();

  const [save, setSave] =
    useState<FranchiseSave | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [tab, setTab] = useState<Tab>("prospects");
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("");
  const [position, setPosition] = useState("");
  const [scoutedOnly, setScoutedOnly] = useState(false);
  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [bonus, setBonus] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const loaded = await storage.getFranchise(params.id);

        if (!cancelled) {
          if (!loaded) {
            setError("Franchise not found.");
          } else {
            setSave(loaded);
          }
        }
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

    void load();

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  async function mutate(
    updater: (universe: GMUniverse) => GMUniverse,
    success: string
  ) {
    if (!save || busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await updateFranchiseUniverse(
        save.id,
        updater,
        save.revision
      );

      const refreshed =
        await storage.getFranchise(save.id);

      if (!refreshed) {
        throw new Error("Unable to reload franchise.");
      }

      setSave(refreshed);
      setMessage(success);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "International transaction failed."
      );
    } finally {
      setBusy(false);
    }
  }

  const universe = save?.universe;
  const state = universe?.internationalFreeAgency;
  const teamId = save?.teamId ?? 0;
  const seed = save?.id ?? "";

  const ready = Boolean(
    state &&
    state.prospects.length > 0 &&
    state.bonusPools.length === 30 &&
    state.scoutingResources.length === 30
  );

  const resources = ready && universe
    ? getInternationalScoutingResources(
        universe,
        teamId
      )
    : null;

  const pool = ready && universe
    ? getOrganizationInternationalBonusPool(
        universe,
        teamId
      )
    : null;

  const reports = new Map(
    (state?.scoutingReports ?? [])
      .filter(report => report.teamId === teamId)
      .map(report => [report.prospectId, report])
  );

  const discoveredIds = new Set(
    resources?.discoveredProspectIds ?? []
  );

  const knownProspects =
    (state?.prospects ?? []).filter(
      prospect => discoveredIds.has(prospect.id)
    );

  const countries = [
    ...new Set(
      knownProspects.map(prospect => prospect.country)
    ),
  ].sort();

  const positions = [
    ...new Set(
      knownProspects.map(prospect => prospect.position)
    ),
  ].sort();

  const prospects = knownProspects
    .filter(
      prospect =>
        prospect.status === "available" &&
        (!country || prospect.country === country) &&
        (!position || prospect.position === position) &&
        (!scoutedOnly || reports.has(prospect.id)) &&
        prospect.name.toLowerCase().includes(
          search.toLowerCase()
        )
    )
    .sort(
      (a, b) =>
        (reports.get(b.id)?.estimatedPotential ?? 0) -
        (reports.get(a.id)?.estimatedPotential ?? 0) ||
        a.name.localeCompare(b.name)
    );

  const selected = knownProspects.find(
    prospect => prospect.id === selectedId
  );

  const selectedReport = selected
    ? reports.get(selected.id)
    : undefined;

  const offers = (state?.offers ?? [])
    .filter(offer => offer.teamId === teamId)
    .slice()
    .reverse();

  const signings = (state?.signings ?? [])
    .filter(signing => signing.teamId === teamId)
    .slice()
    .reverse();

  const open = Boolean(
    state &&
    universe &&
    state.status === "open" &&
    universe.currentDate >= state.signingPeriodStart &&
    universe.currentDate <= state.signingPeriodEnd
  );

  const scoutingOpen = Boolean(
    state &&
    universe &&
    state.status !== "completed" &&
    universe.currentDate >= state.initializedDate &&
    universe.currentDate <= state.signingPeriodEnd
  );

  const fieldClass =
    "gm-acquisition-field";

  return (
    <main className="gm-content gm-international-workspace">
      <Link
        href={"/play-gm/franchise/" + params.id}
        className="gm-button"
      >
        Back to Franchise Headquarters
      </Link>

      <div className="gm-eyebrow mt-6">
        {save?.teamName} · Baseball Operations
      </div>
      <h1 className="gm-heading mt-2">
        International Free Agency
      </h1>

      <p className="mt-2 text-slate-400">
        Discover international talent, evaluate prospects and negotiate signing bonuses.
      </p>

      {error && (
        <div className="mt-5 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-red-300">
          {error}
        </div>
      )}

      {message && (
        <div className="mt-5 rounded-lg border border-green-500/40 bg-green-500/10 p-4 text-green-300">
          {message}
        </div>
      )}

      {loading ? (
        <p className="mt-8">Loading franchise...</p>
      ) : !universe ? (
        <p className="mt-8">Franchise universe unavailable.</p>
      ) : !ready ? (
        <section className="mt-8 gm-panel p-6">
          <h2 className="text-xl font-bold">
            International Signing Program
          </h2>
          <p className="mt-3 text-slate-400">
            Initialize the international prospect class,
            scouting resources and organization bonus pools.
          </p>
          <button
            className={buttonClass + " mt-5"}
            disabled={busy}
            onClick={() => void mutate(
              current => {
                let next = current.internationalFreeAgency
                  ? current
                  : initializeInternationalSigningPeriod(
                      current
                    );

                next = generateInternationalProspects(
                  next,
                  seed
                );

                next = initializeInternationalBonusPools(
                  next
                );

                return initializeInternationalScoutingResources(
                  next,
                  seed
                );
              },
              "International signing program initialized."
            )}
          >
            Initialize International Free Agency
          </button>
        </section>
      ) : (
        <>
          <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Available Bonus Pool",
                value: money(
                  getInternationalBonusPoolRemaining(pool!)
                ),
              },
              {
                label: "Committed Bonuses",
                value: money(pool!.committedBonusMillions),
              },
              {
                label: "Bonus Pool Spent",
                value: money(pool!.spentBonusMillions),
              },
              {
                label: "Scouting Points",
                value:
                  resources!.totalPoints -
                  resources!.usedPoints +
                  " / " + resources!.totalPoints,
              },
            ].map(item => (
              <div
                key={item.label}
                className="gm-panel gm-acquisition-metric p-5"
              >
                <p className="text-sm text-slate-400">
                  {item.label}
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {item.value}
                </p>
              </div>
            ))}
          </section>

          <section className="mt-5 gm-panel p-5">
            <div className="flex flex-wrap justify-between gap-4">
              <div>
                <h2 className="font-bold">
                  {state!.signingYear} Signing Period
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {state!.signingPeriodStart} through{" "}
                  {state!.signingPeriodEnd}
                </p>
              </div>
              <span className="gm-acquisition-status">
                {state!.status}
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-400">
              {knownProspects.length} discovered prospects ·{" "}
              {reports.size} scouting reports ·{" "}
              {signings.length} completed signings
            </p>
          </section>

          <div className="mt-8 flex flex-wrap gap-2">
            {([
              ["prospects", "Prospect Board"],
              ["offers", "My Offers"],
              ["signings", "Completed Signings"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                className={
                  "gm-acquisition-tab " +
                  (tab === value ? "is-active" : "")
                }
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "prospects" && (
            <section className="gm-panel mt-5 p-5">
              <h2 className="gm-section-heading mb-2">
                International Prospect Board
              </h2>
              <p className="gm-muted mb-5 text-sm">
                Showing {prospects.length} available prospects.
                Evaluations reflect your organization's scouting reports.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  className={fieldClass}
                  placeholder="Search prospects"
                  value={search}
                  onChange={event =>
                    setSearch(event.target.value)
                  }
                />

                <select
                  className={fieldClass}
                  value={country}
                  onChange={event =>
                    setCountry(event.target.value)
                  }
                >
                  <option value="">All countries</option>
                  {countries.map(value => (
                    <option key={value}>{value}</option>
                  ))}
                </select>

                <select
                  className={fieldClass}
                  value={position}
                  onChange={event =>
                    setPosition(event.target.value)
                  }
                >
                  <option value="">All positions</option>
                  {positions.map(value => (
                    <option key={value}>{value}</option>
                  ))}
                </select>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={scoutedOnly}
                    onChange={event =>
                      setScoutedOnly(event.target.checked)
                    }
                  />
                  Scouted only
                </label>

                <button
                  className={buttonClass}
                  disabled={
                    busy ||
                    !scoutingOpen ||
                    resources!.totalPoints -
                      resources!.usedPoints < 5
                  }
                  onClick={() => void mutate(
                    current => discoverInternationalProspects(
                      current,
                      teamId,
                      seed,
                      country || undefined
                    ),
                    "Prospect discovery processed."
                  )}
                >
                  Discover Prospects (5 pts)
                </button>
              </div>

              {selected && (
                <div className="gm-panel gm-acquisition-selection mt-5 p-6">
                  <div className="flex justify-between gap-4">
                    <h2 className="text-xl font-bold">
                      {selected.name}
                    </h2>
                    <button
                      className="text-slate-400"
                      onClick={() => setSelectedId(null)}
                    >
                      Close
                    </button>
                  </div>

                  <p className="mt-2 text-slate-400">
                    {selected.position} · {selected.country}
                    {" · Born "}{selected.birthDate}
                  </p>

                  <div className="mt-5 grid gap-4 sm:grid-cols-3">
                    <div>
                      <p className="text-sm text-slate-400">
                        Estimated Potential
                      </p>
                      <p className="text-xl font-bold">
                        {selectedReport?.estimatedPotential ?? "Unknown"}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-400">
                        Estimated Ability
                      </p>
                      <p className="text-xl font-bold">
                        {selectedReport?.estimatedCurrentAbility ?? "Unknown"}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-400">
                        Scouting Confidence
                      </p>
                      <p className="text-xl font-bold">
                        {selectedReport?.confidence ?? 0}%
                      </p>
                      <div className="gm-acquisition-progress mt-3">
                        <div style={{
                          width: Math.max(0, Math.min(
                            100, selectedReport?.confidence ?? 0
                          )) + "%"
                        }} />
                      </div>
                    </div>
                  </div>

                  <p className="mt-5 text-sm text-slate-300">
                    Expected signing bonus:{" "}
                    {money(selected.expectedBonusMillions)}
                  </p>

                  <button
                    className={buttonClass + " mt-4"}
                    disabled={
                      busy ||
                      !scoutingOpen ||
                      selected.status !== "available" ||
                      (selectedReport?.scoutingLevel ?? 0) >= 5 ||
                      selectedReport?.scoutingDate ===
                        universe.currentDate ||
                      resources!.totalPoints -
                        resources!.usedPoints <
                        (selectedReport?.scoutingLevel ?? 0) + 1
                    }
                    onClick={() => void mutate(
                      current => spendInternationalScoutingPoints(
                        current,
                        teamId,
                        selected.id,
                        seed
                      ),
                      "Scouting evaluation completed."
                    )}
                  >
                    Scout Prospect ({
                      (selectedReport?.scoutingLevel ?? 0) + 1
                    } pts)
                  </button>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className={fieldClass}
                      placeholder="Signing bonus in dollars"
                      value={bonus}
                      onChange={event =>
                        setBonus(event.target.value)
                      }
                    />
                    <button
                      className={buttonClass}
                      disabled={
                        busy ||
                        !open ||
                        selected.status !== "available" ||
                        !Number.isSafeInteger(Number(bonus)) ||
                        Number(bonus) <= 0 ||
                        offers.some(
                          offer =>
                            offer.prospectId === selected.id &&
                            offer.status === "pending"
                        )
                      }
                      onClick={() => void mutate(
                        current => submitInternationalSigningOffer(
                          current,
                          teamId,
                          selected.id,
                          Number(bonus) / 1000000
                        ),
                        "International signing offer submitted."
                      )}
                    >
                      Submit Signing Offer
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-5 overflow-x-auto rounded-xl border border-slate-700">
                <table className="gm-table w-full whitespace-nowrap text-left text-sm">
                  <thead className="bg-slate-800 text-slate-300">
                    <tr>
                      {[
                        "Prospect",
                        "Country",
                        "Position",
                        "Potential",
                        "Ability",
                        "Confidence",
                        "Expected Bonus",
                      ].map(label => (
                        <th key={label} className="p-4">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {prospects.map(prospect => {
                      const report = reports.get(prospect.id);

                      return (
                        <tr
                          key={prospect.id}
                          className="border-t border-white/5"
                        >
                          <td className="p-4">
                            <button
                              className="gm-acquisition-player"
                              onClick={() => {
                                setSelectedId(prospect.id);
                                setBonus(String(Math.round(
                                  prospect.expectedBonusMillions *
                                  1000000
                                )));
                              }}
                            >
                              {prospect.name}
                            </button>
                          </td>
                          <td className="p-4">{prospect.country}</td>
                          <td className="p-4">{prospect.position}</td>
                          <td className="p-4">
                            {report?.estimatedPotential ?? "—"}
                          </td>
                          <td className="p-4">
                            {report?.estimatedCurrentAbility ?? "—"}
                          </td>
                          <td className="p-4">
                            {report ? (
                              <div className="gm-acquisition-confidence">
                                <span>{report.confidence}%</span>
                                <div className="gm-acquisition-progress">
                                  <div style={{
                                    width: Math.max(0, Math.min(
                                      100, report.confidence
                                    )) + "%"
                                  }} />
                                </div>
                              </div>
                            ) : "—"}
                          </td>
                          <td className="p-4">
                            {money(prospect.expectedBonusMillions)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {prospects.length === 0 && (
                  <p className="p-6 text-slate-400">
                    No available prospects match these filters.
                  </p>
                )}
              </div>
            </section>
          )}

          {tab === "offers" && (
            <section className="mt-5 space-y-3">
              {offers.length === 0 && (
                <p className="text-slate-400">
                  No international signing offers submitted.
                </p>
              )}

              {offers.map(offer => (
                <div
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-4 gm-panel p-5"
                >
                  <div>
                    <h3 className="font-bold">
                      {state!.prospects.find(
                        prospect =>
                          prospect.id === offer.prospectId
                      )?.name ?? "International prospect"}
                    </h3>
                    <p className="mt-2 text-sm text-slate-400">
                      {money(offer.bonusMillions)} ·{" "}
                      Offered {offer.offeredDate}
                    </p>
                  </div>
                  <span className="font-semibold uppercase">
                    {offer.status}
                  </span>
                  {offer.status === "pending" && (
                    <button
                      className="rounded-lg bg-red-600/20 px-4 py-2 text-sm font-semibold text-red-300"
                      disabled={busy || !open}
                      onClick={() => void mutate(
                        current => withdrawInternationalSigningOffer(
                          current,
                          teamId,
                          offer.id
                        ),
                        "Signing offer withdrawn."
                      )}
                    >
                      Withdraw Offer
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}

          {tab === "signings" && (
            <section className="mt-5 space-y-3">
              {signings.length === 0 && (
                <p className="text-slate-400">
                  No completed international signings.
                </p>
              )}

              {signings.map(signing => (
                <div
                  key={signing.id}
                  className="gm-panel gm-acquisition-completed p-5"
                >
                  <h3 className="font-bold">
                    {state!.prospects.find(
                      prospect =>
                        prospect.id === signing.prospectId
                    )?.name ?? "International prospect"}
                  </h3>
                  <p className="mt-2 text-sm text-slate-400">
                    {money(signing.bonusMillions)} ·{" "}
                    Signed {signing.signingDate}
                  </p>
                  <p className="mt-2 text-sm text-green-400">
                    Professional signing completed
                  </p>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}
